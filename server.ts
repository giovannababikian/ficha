import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '25mb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Endpoint to parse workout PDF / image / text
app.post('/api/parse-workout', async (req, res) => {
  try {
    const { fileBase64, mimeType, text } = req.body;

    if (!fileBase64 && !text) {
      return res.status(400).json({ error: 'Nenhum arquivo ou texto fornecido.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'Chave GEMINI_API_KEY não configurada no servidor. Utilize a inserção manual ou configure a chave.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const parts: any[] = [];

    if (fileBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: fileBase64,
        },
      });
    }

    const promptText = `
Você é um especialista em educação física e análise de fichas de treino de musculação.
Analise a ficha de treino (PDF, imagem ou texto) fornecida pelo usuário, que pode ter qualquer diagramação ou formato (ex.: Treino ABC, ABCD, ABCDE, Full Body, Upper/Lower, consultoria, etc.).

Extraia a estrutura completa e organizada do treino:
1. Nome/Título da Ficha (ex.: "Hipertrofia ABCD", "Treino Consultoria 2026", "Treino A/B/C")
2. Para cada dia de treino:
   - "label": Dia ou Identificador curto (ex.: "Segunda", "Terça", "Treino A", "Dia 1", "Perna", "Peito")
   - "subtitle": Subtítulo ou grupamento muscular (ex.: "Peito e Tríceps", "Quadríceps", "Costas e Bíceps", "Superiores")
   - "focus": Descrição breve do foco (ex.: "Foco em peitoral e tríceps")
   - "warmupCard": Opcional, aquecimento do dia se mencionado (title, restSeconds em número, description)
   - "exercises": Lista de exercícios contendo:
       * "name": Nome do exercício (com numeração se aplicável, ex.: "1. Supino Reto com Barra")
       * "targetSetsReps": Séries e repetições (ex.: "4x 8-10 reps", "3x 12 reps", "3x 45s")
       * "restSeconds": Tempo de pausa/descanso sugerido em SEGUNDOS (número inteiro: ex.: 60, 75, 90, 120; padrão: 60 se não especificado)
       * "notes": Dicas de postura, pegada ou cadência mencionadas na ficha
       * "hasWeightInput": boolean (true para exercícios com sobrecarga/halter/barra/máquina, false para alongamentos/cardio/peso do corpo sem carga)

${text ? `Texto fornecido pelo usuário:\n${text}` : ''}
`;

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            programTitle: {
              type: Type.STRING,
              description: 'Nome da ficha ou programa de treino identificado',
            },
            description: {
              type: Type.STRING,
              description: 'Breve descrição ou objetivo do programa',
            },
            days: {
              type: Type.ARRAY,
              description: 'Lista de dias ou divisões de treino da ficha',
              items: {
                type: Type.OBJECT,
                properties: {
                  label: {
                    type: Type.STRING,
                    description: 'Rótulo do dia (ex: Segunda, Dia 1, Treino A)',
                  },
                  subtitle: {
                    type: Type.STRING,
                    description: 'Subtítulo do dia (ex: Peitoral e Tríceps)',
                  },
                  focus: {
                    type: Type.STRING,
                    description: 'Foco muscular do dia',
                  },
                  warmupCard: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      restSeconds: { type: Type.INTEGER },
                      description: { type: Type.STRING },
                    },
                  },
                  exercises: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        targetSetsReps: { type: Type.STRING },
                        restSeconds: { type: Type.INTEGER },
                        notes: { type: Type.STRING },
                        hasWeightInput: { type: Type.BOOLEAN },
                      },
                      required: ['name', 'targetSetsReps', 'restSeconds', 'hasWeightInput'],
                    },
                  },
                },
                required: ['label', 'subtitle', 'focus', 'exercises'],
              },
            },
          },
          required: ['programTitle', 'days'],
        },
      },
    });

    const parsedData = JSON.parse(response.text || '{}');
    return res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error('Error parsing workout with Gemini:', error);
    return res.status(500).json({
      error: 'Não foi possível interpretar o arquivo. ' + (error?.message || ''),
    });
  }
});

// Vite middleware in development or static serve in production
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();

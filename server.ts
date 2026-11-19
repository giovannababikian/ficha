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
        error: 'Chave GEMINI_API_KEY não configurada no servidor (Settings > Secrets).',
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
Você é um especialista em educação física e leitura estruturada de fichas de treino de musculação e corrida.
Analise a ficha de treino (PDF, imagem ou texto) fornecida pelo usuário. Ela pode ter QUALQUER diagramação:
- Tabela semanal no topo (ex.: SEG: Fullbody A, TER: Corrida + Core, QUA: Fullbody B, QUI: Off, SEX: Fullbody C, SÁB: Corrida + Core, DOM: Off) ligada a blocos detalhados abaixo.
- Divisões tradicionais (Treino A/B/C, ABCD, Upper/Lower, Push/Pull/Legs).
- Itens marcados com asterisco (*) ou cor cinza indicando exercícios opcionais / versão curta.
- Dias de descanso ("Off" ou "Descanso").
- Blocos de corrida/cardio/core junto com musculação.

Regras importantes de extração:
1. Se houver um cronograma semanal (ex.: SEG a DOM) onde dois dias repetem o mesmo bloco (ex.: TER e SÁB fazem "Corrida + Core"), retorne cada dia da semana separadamente no array "days", preenchendo os exercícios correspondentes em cada dia! Para dias de descanso ("Off"), defina "isRestDay": true e "exercises": [].
2. Para cada dia em "days":
   - "label": Sigla ou identificador curto (ex.: "SEG", "TER", "QUA", "Treino A", "Dia 1").
   - "fullDayName": Nome completo se aplicável (ex.: "Segunda-feira").
   - "subtitle": Nome da sessão (ex.: "Fullbody A", "Corrida + Core", "Off", "Peito e Tríceps").
   - "focus": Foco principal em poucas palavras.
   - "durationLabel": Duração informada, se houver (ex.: "1h30 | 1h15 sem *").
   - "scheduleTime": Horário se houver (ex.: "16h", "5h30").
   - "isRestDay": true se for dia Off/Descanso, caso contrário false.
   - "warmupCard": Opcional, se houver aquecimento específico (title, restSeconds, description).
   - "cardioOptions": Opcional, se o dia oferecer opções de corrida/cardio (ex.: Contínuo leve Z2 30-40 min ou Intervalado 1' forte / 2' leve 6-8x).
   - "exercises": Lista de exercícios com:
       * "name": Nome exato do exercício (mantenha o "*" no nome se existir na ficha).
       * "targetSetsReps": Séries e repetições/volume exatamente como na ficha (ex.: "3 × 6–8", "3 × 30–45 s", "2 × 10–12 cada").
       * "restSeconds": Descanso sugerido em SEGUNDOS (ex.: 150 ou 120 para compostos como agachamento/terra/supino/remada, 60-75 para isoladores, 45 para core/panturrilha).
       * "notes": Observação útil (ex.: "Composto: 2–3 min pausa", "Item * opcional", troca sugerida se houver).
       * "hasWeightInput": true para exercícios com carga externa, false para peso corporal/prancha/corrida/alongamento.
       * "isOptional": true se o item tiver asterisco (*) ou estiver marcado como opcional/corte para versão curta.
3. "guidelines": Lista resumida das regras/observações gerais da ficha (ex.: como executar, restrições de ombro/lombar, progressão, nutrição/sono).

${text ? `Texto fornecido pelo usuário:\n${text}` : ''}
`;

    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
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
              description: 'Subtítulo ou objetivo do programa',
            },
            guidelines: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Diretrizes gerais, progressão, cuidados de dor ou base nutricional',
            },
            days: {
              type: Type.ARRAY,
              description: 'Lista de dias ou divisões de treino da ficha',
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  fullDayName: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  durationLabel: { type: Type.STRING },
                  scheduleTime: { type: Type.STRING },
                  isRestDay: { type: Type.BOOLEAN },
                  warmupCard: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      restSeconds: { type: Type.INTEGER },
                      description: { type: Type.STRING },
                    },
                  },
                  cardioOptions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        volume: { type: Type.STRING },
                        notes: { type: Type.STRING },
                        timerSeconds: { type: Type.INTEGER },
                      },
                      required: ['label', 'volume'],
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
                        isOptional: { type: Type.BOOLEAN },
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

    const rawText = (response.text || '{}').trim();
    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsedData = JSON.parse(cleanedJson);

    if (!parsedData.days || !Array.isArray(parsedData.days) || parsedData.days.length === 0) {
      return res.status(422).json({
        error: 'Não foi possível identificar divisões de treino válidas neste arquivo.',
      });
    }

    return res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error('Error parsing workout with Gemini:', error);
    const status = error?.status || 500;
    return res.status(status >= 400 && status < 600 ? status : 500).json({
      error: 'Não foi possível interpretar o arquivo com a IA. ' + (error?.message || ''),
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

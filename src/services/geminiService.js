const https = require('https');

function getApiKey() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key || key.trim() === '') {
    throw new Error('OPENROUTER_API_KEY is not set in .env');
  }
  return key.trim();
}

function requestOpenRouter(prompt) {
  const model = process.env.OPENROUTER_MODEL?.trim() || 'openrouter/auto';
  const body = JSON.stringify({
    model,
    messages: [
      { role: 'user', content: prompt }
    ],
    temperature: 0.6
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getApiKey()}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:5173',
          'X-Title': 'PlanIt'
        }
      },
      res => {
        let data = '';

        res.on('data', chunk => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const json = JSON.parse(data);

            if (res.statusCode && res.statusCode >= 400) {
              const message = json?.error?.message || json?.message || data || 'OpenRouter error';
              return reject(new Error(message));
            }

            if (!json.choices || !json.choices.length) {
              return reject(new Error('Empty AI response'));
            }

            const text = json.choices[0].message?.content?.trim();
            if (!text) return reject(new Error('Empty AI response'));
            resolve(text);
          } catch (_err) {
            reject(new Error('Failed to parse AI response'));
          }
        });
      }
    );

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function callAI(prompt, isText = false) {
  const text = await requestOpenRouter(prompt);

  if (isText) return text;

  const clean = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(clean);
  } catch {
    return JSON.parse(
      clean.replace(/^[^{\[]+/, '').replace(/[^}\]]+$/, '').trim()
    );
  }
}

module.exports = {
  callAI
};
import OpenAI from 'openai';

export async function summarizeContent(
  apiKey: string,
  content: string,
  maxTokens: number = 200
): Promise<string> {
  const openai = new OpenAI({ apiKey });

  const completion = await openai.chat.completions.create({
    model: 'gpt-3.5-turbo',
    messages: [
      {
        role: 'system',
        content: 'You are a technical newsletter writer. Summarize AI news concisely and technically for developers.'
      },
      {
        role: 'user',
        content: `Summarize this AI news item in 2-3 sentences:\n\n${content}`
      }
    ],
    max_tokens: maxTokens,
    temperature: 0.7
  });

  return completion.choices[0].message.content || '';
}

export async function generateEmbedding(
  apiKey: string,
  text: string
): Promise<number[]> {
  const openai = new OpenAI({ apiKey });

  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text
  });

  return response.data[0].embedding;
}

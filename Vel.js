/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run "npm run dev" in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run "npm run deploy" to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

// === CONFIG ===
const TELEGRAM_BOT_TOKEN = '7869032446:AAFmKh6Wm1P3wLfSDRZNBk7ogROJCQgn8L0';
const NOTION_DATABASE_ID = '25b84e99-60db-807c-9a32-cea0683cec5f';
const NOTION_TOKEN = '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';
const WEBHOOK_SECRET = 'your-secret-token-123';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    if (url.pathname === '/') {
      return new Response('Bot is running!', { status: 200 });
    }
    
    if (url.pathname === '/webhook/set') {
      return await setWebhook(request);
    }
    
    if (url.pathname === '/webhook' && request.method === 'POST') {
      return await handleTelegramUpdate(request);
    }
    
    return new Response('Unknown endpoint', { status: 404 });
  }
};

async function setWebhook(request) {
  const webhookUrl = `${request.url.split('/webhook/set')[0]}/webhook`;
  const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook`;
  
  try {
    const response = await fetch(telegramApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: WEBHOOK_SECRET
      })
    });
    
    const result = await response.json();
    return new Response(JSON.stringify(result, null, 2), {
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    return new Response(`Error: ${error.message}`, { status: 500 });
  }
}

async function handleTelegramUpdate(request) {
  try {
    const secretToken = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
    if (secretToken !== WEBHOOK_SECRET) {
      return new Response('Unauthorized', { status: 401 });
    }
    
    const update = await request.json();
    
    if (update.message && update.message.text) {
      await handleMessage(update.message);
    }
    
    return new Response('OK', { status: 200 });
  } catch (error) {
    return new Response('Internal Server Error', { status: 500 });
  }
}

async function handleMessage(message) {
  const chatId = message.chat.id;
  const userMessage = message.text;
  
  try {
    const success = await saveToNotion(userMessage);
    
    if (success) {
      await sendTelegramMessage(chatId, "✅ Message saved to Notion");
    } else {
      await sendTelegramMessage(chatId, "❌ Failed to save to Notion");
    }
  } catch (error) {
    await sendTelegramMessage(chatId, "❌ Failed to save to Notion");
  }
}

async function saveToNotion(message) {
  const notionUrl = "https://api.notion.com/v1/pages";
  
  const data = {
    "parent": { "database_id": NOTION_DATABASE_ID },
    "properties": {
      "Message": {
        "title": [{ "text": { "content": message } }]
      }
    }
  };
  
  try {
    const response = await fetch(notionUrl, {
      method: 'POST',
      headers: {
        "Authorization": `Bearer ${NOTION_TOKEN}`,
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28"
      },
      body: JSON.stringify(data)
    });
    
    return response.ok;
  } catch (error) {
    return false;
  }
}

async function sendTelegramMessage(chatId, text) {
  const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  
  try {
    await fetch(telegramApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: text
      })
    });
  } catch (error) {
    console.error('Error sending message:', error);
  }
}

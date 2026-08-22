// Listens for 90 seconds to detect when bot is added to a channel
const axios = require('axios');
const TOKEN = process.env.BOT_TOKEN;
const url = `https://api.telegram.org/bot${TOKEN}`;

(async () => {
  console.log('👀 Listening for channel add event (90 seconds)...');
  const deadline = Date.now() + 90000;
  let offset;
  while (Date.now() < deadline) {
    try {
      const { data } = await axios.get(`${url}/getUpdates`, {
        params: { offset, timeout: 10, allowed_updates: JSON.stringify(['my_chat_member', 'channel_post', 'message']) },
        timeout: 15000,
      });
      for (const u of data.result || []) {
        offset = u.update_id + 1;
        if (u.my_chat_member) {
          const chat = u.my_chat_member.chat;
          const who = u.my_chat_member.from;
          const status = u.my_chat_member.new_chat_member?.status;
          console.log(`\n✅ BOT ADDED!`);
          console.log(`Chat ID: ${chat.id}`);
          console.log(`Title:   ${chat.title || 'N/A'}`);
          console.log(`Type:    ${chat.type}`);
          console.log(`By:      ${who.first_name} (${who.id})`);
          console.log(`Status:  ${status}`);
          console.log(`\n>>> SAVE THIS CHAT ID: ${chat.id} <<<\n`);
          require('fs').writeFileSync('channel.txt', String(chat.id));
          process.exit(0);
        }
      }
    } catch (e) {
      console.error('poll error:', e.message);
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('⏰ No add event detected within 90 seconds.');
  process.exit(1);
})();

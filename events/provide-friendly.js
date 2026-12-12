module.exports = {
    name: 'messageCreate',
    once: false,
    global: false,
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        if (message.content.includes(imports.client.user)) return message.reply('Hello!');
        // this needs manually adjusted to whatever the command prefix is
        if (!message.content.startsWith('mc')) return;
        if (message.content[2] === ';') return;
        if (/^(?:[a-z]|\s)$/i.test(message.content[2])) return;
        message.reply(`Its \`mc;\`... Not \`${message.content.slice(0, 3)}\`....`);
    }
}
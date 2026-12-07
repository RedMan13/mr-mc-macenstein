const { EmbedBuilder, messageLink } = require('discord.js');

module.exports = {
    name: 'messageUpdate',
    once: false,
    global: false,
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (oldMessage, message) => {
        const logsChannel = await dbs.database.channel(dbs.config.channels.saintlets);
        const editTarget = logsChannel.get('responses')?.[message.id];
        if (!editTarget) return;

        let [naughty, reason] = message.content.split(/;\s*/i);
        if (reason && !['naughty', 'nice', 'ultra naughty', 'neutral', 'banned'].includes(naughty))
            return message.react('<:no:1164832595478069299>');
        if (!reason) {
            reason = naughty;
            naughty = 'neutral';
        }

        const messageChannel = await dbs.database.channel(editTarget.wishChannel);
        /** @type {import('discord.js').Webhook} */
        const webhook = await imports.client.fetchWebhook(messageChannel.get('webhookId'), messageChannel.get('webhookToken')).catch(err => console.warn(err));

        const author = await imports.client.users.fetch(editTarget.wishAuthor);
        const channel = await imports.client.channels.fetch(editTarget.channel);
        const target = await channel.messages.fetch(editTarget.message);

        let color = "#ff4747";
        if (naughty.includes('nice')) color = "#37ff37";
        else if (naughty.includes('ultra naughty')) color = "#750000";
        else if (naughty.includes('naughty')) color = "#ff4747";
        else if (naughty.includes('neutral')) color = "#ffce47";
        else if (naughty.includes('banned')) color = '#010101';
        
        const embed = new EmbedBuilder()
            .setColor(color)
            .setTitle(`${author.username} is on the ${naughty} list!`)
            .setDescription(`${reason}\n-# ${messageLink(editTarget.wishChannel, editTarget.wishMessage, editTarget.wishGuild)}`)
            .setAuthor({
                name: "Santa Claus",
                url: "https://godslayerakp.gay",
                iconURL: "https://cdn.discordapp.com/attachments/1551733469208383489/1577180381546020966/santa.jpeg?ex=6b0f9f31&is=6b0e4db1&hm=cce1712c365ed716c7a11895c6a8ec531ba5b608fb0ede6acaf216856a550dfa&",
            });
        const success = webhook
            ? await webhook.editMessage(target, { embeds: [embed] }).catch(err => console.warn(err))
            : await target.edit({ embeds: [embed] }).catch(err => console.warn(err));
        if (!success) target.edit(`You are ${naughty} because ${reason}`.slice(0, 2000));

        delete logsChannel.get('responses')[message.id];
        message.react('<:yes:1164828602609717248>');
        logsChannel.flush();
    }
}
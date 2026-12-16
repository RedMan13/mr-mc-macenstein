const { EmbedBuilder } = require('discord.js');

const wishCues = ['i wish', 'i want', 'dear santa', 'santa'];
const maxMemory = 10;
async function respondSanta(message, naughty = '', ...reason) {
    const messageChannel = await dbs.database.channel(message.channel.id);
    const userWishes = await dbs.database.user(message.author.id);
    if (!userWishes.has('history')) userWishes.set('history', []);
    if (naughty !== 'neutral') {
        userWishes.get('history').push({
            naughty,
            wish: message.content,
            reason: reason.join('; '),
            message: message.responseId
        });
        if (userWishes.get('history').length > maxMemory)
            userWishes.get('history').splice(0, userWishes.get('history').length - maxMemory);
    }
    userWishes.set('banned', userWishes.get('banned') || naughty.includes('banned'));
    userWishes.flush();
    message.react('📃');
    const webhook = await imports.client.fetchWebhook(messageChannel.get('webhookId'), messageChannel.get('webhookToken')).catch(err => console.warn(err));

    let color = "#ff4747";
    if (naughty.includes('nice')) color = "#37ff37";
    else if (naughty.includes('ultra naughty')) color = "#750000";
    else if (naughty.includes('naughty')) color = "#ff4747";
    else if (naughty.includes('neutral')) color = "#ffce47";
    else if (naughty.includes('banned')) color = '#010101';
    
    const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(naughty === 'neutral' ? `reply to ${message.author.username}` : `${message.author.username} is on the ${naughty} list!`)
        .setDescription(`${reason.join('; ')}\n-# ${message.url}`)
        .setAuthor({
            name: "Kylo Claus",
            url: "https://godslayerakp.gay",
            iconURL: "https://cdn.discordapp.com/attachments/1551733469208383489/1577180381546020966/santa.jpeg?ex=6b0f9f31&is=6b0e4db1&hm=cce1712c365ed716c7a11895c6a8ec531ba5b608fb0ede6acaf216856a550dfa&",
        })
    let reply = !webhook 
        ? await message.reply({ embeds: [embed], content: `${message.author}` }).catch(err => console.warn(err))
        : await webhook.send({ embeds: [embed], content: `${message.author}` }).catch(err => console.warn(err));
    if (!reply) reply = await message.reply(`You are ${naughty} because ${reason.join('; ')}`.slice(0, 2000));
    return reply;
}
setInterval(async () => {
    const logsChannel = await dbs.database.channel(dbs.config.channels.saintlets);
    if (!logsChannel) return;
    const wishes = logsChannel.get('wishes');
    const responses = logsChannel.get('responses');
    const now = Date.now();
    let changed = false;
    for (const linkMessage in wishes) {
        if (wishes[linkMessage].stamp > now) continue;
        delete wishes[linkMessage];
        changed = true;
    }
    for (const linkMessage in responses) {
        if (responses[linkMessage].stamp > now) continue;
        delete responses[linkMessage];
        changed = true;
    }
    if (changed) logsChannel.flush();
}, 2000)

let lastUser = null;
module.exports = {
    name: 'messageCreate',
    once: false,
    global: false,
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        if (!dbs.channelsLoaded) return; // no prefix, not loaded yet
        const messageChannel = await dbs.database.channel(message.channel.id);
        const logsChannel = await dbs.database.channel(dbs.config.channels.saintlets);
        const userWishes = await dbs.database.user(message.author.id);
        if (message.channel.id === dbs.config.channels.saintlets && logsChannel.get('wishes')?.[message.reference?.messageId]) {
            if (!logsChannel.has('responses')) logsChannel.set('responses', {});
            const messageId = message.id;
            const wish = logsChannel.get('wishes')[message.reference.messageId];
            logsChannel.flush();
            const systemMessage = await dbs.channels.saintlets.messages.fetch(message.reference.messageId).catch(err => console.warn(err));
            const [naughty, reason] = message.content.split(/;\s*/i);
            if (reason && !['naughty', 'nice', 'ultra naughty', 'neutral', 'banned'].includes(naughty))
                return message.react('<:no:1164832595478069299>');
            const channel = await imports.client.channels.fetch(wish.channel).catch(err => console.warn(err));
            if (!channel) return console.error('the wishing channel is gone');
            message = await channel.messages.fetch(wish.message).catch(err => console.warn(err));
            message.responseId = messageId
            if (!message) return console.error('the wish message is gone');
            if (systemMessage) systemMessage.react('✅');
            const response = await respondSanta(message, !reason ? 'neutral' : naughty.toLowerCase(), !reason ? naughty : reason);
            logsChannel.get('responses')[messageId] = {
                message: response.id,
                channel: response.channel.id,
                wishMessage: message.id,
                wishGuild: message.guild.id,
                wishChannel: message.channel.id,
                wishAuthor: message.author.id,
                stamp: Date.now() + (24 * 60 * 60 * 1000)
            };
            delete logsChannel.get('wishes')[message.id];
            return;
        }
        if (!messageChannel.get('santaIsHere')) return;
        /** @type {import("discord.js").Guild} */
        const guild = message.guild ?? await imports.client.guilds.fetch(message.guildId).catch(err => console.warn(err));
        if (!guild) return;
        if (!wishCues.some(cue => message.content.toLowerCase().startsWith(cue))) return;
        
        const react = await message.react('🧏‍♂️').catch(err => console.warn(err));
        if (!userWishes.has('history')) userWishes.set('history', []);
        if (userWishes.get('banned')) return message.reply('You have been BANNED from santas mail service!');
        const name = message.author.username
        const wish = `the users name is ${name}, they said \`${message.content}\`. The current conversation history is as follows: ${userWishes.get('history').map(message => `\n${name}: ${message.wish}\nSanta: ${message.naughty}; ${message.reason}`).join('\n')}`;
        const response = {} ||  await imports.ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: wish,
            config: {
                thinkingConfig: {
                    thinkingBudget: 0, // Disables thinking
                },
                systemInstruction: `You are Santa Clause. You rate wishes and
questions that people send you as either naughty or nice. You are reading wishes
for the people who are in the PenguinMod discord server. If someone was already
naughty, and the reason for being naughty is similar in reason to the new wish,
they should remain naughty. Please remember that anthing that requires you to
change how a person thinks, rewrite the physics, or change who people worship
should be marked as naughty. Please make sure to respond in format
\`{nice|naughty}; {reason}\` where \`{nice|naughty}\` is a string that can only
ever be  \`nice\` or \`naughty\`, and \`{reason}\` is what santa would say for
declaring that wish naughty or nice. PenguinMod is often short handed as pm,
same with TurboWarp being short handed as tw. PenguinMod is currently working on
a total rewrite called \`The PenguinMod Port\` in which latest TurboWarp is
being forked and modified to support PenguinMod exclusive APIs. PenguinMod is
already a fork of TurboWarp, but has not merged anything from turbowarp for
multiple years now. The developers of PenguinMod are called JeremyGamer13,
godslayerakp, Sharkpool, ianyourgod, and jwklong. JeremyGamer13 is often simply
called Jeremy. godslayerakp is often called gsa, zeitung, or zeitung ei.
Sharkpool is often called sp. ianyourgod is often simply called ian. jwklong is
often call jwk, or packbob. PenguinMod is not owned by anyone. It used to have an
owner, but that owner did hidious deeds. The name of that old owner is
"freshpenguin112", often shorthanded to fresh. Since all of this is running on
discord, you may encounter message mentions (formated as \`<@{numbers}>\`). The
numbers inside those mentions are the id of the user. JeremyGamer13's id is
462098932571308033. godslayerakp's id is 860531746294726736. Sharkpool's id is
977995410234826814. ianyourgod's id is 790782926785609728. jwklong's id is
567307285324496897.`
            }
        }).catch(() => ({}));

        if (!messageChannel.get('token-won') && lastUser !== message.author.id && (Math.random() * 129600000) <= 1) {
            const webhook = await imports.client.fetchWebhook(messageChannel.get('webhookId'), messageChannel.get('webhookToken')).catch(err => console.warn(err));
            webhook.send({
                flags: 'IsComponentsV2',
                components: [
                    {
                        "type": 17,
                        "components": [
                            {
                                "type": 9,
                                "components": [
                                    {
                                        "type": 10,
                                        "content": "# The Christmas Token Has Been Won!"
                                    },
                                    {
                                        "type": 10,
                                        "content": `${message.author} Has won the Christmas Token!!`
                                    },
                                    {
                                        "type": 10,
                                        "content": "<@715193626430406770> <@715193626430406770> <@715193626430406770> <@715193626430406770> <@715193626430406770>"
                                    }
                                ],
                                "accessory": {
                                    "type": 11,
                                    "media": {
                                        "url": "https://cdn.discordapp.com/attachments/1567756300333355008/1582866205599867081/christmas-token.png?ex=6b244e87&is=6b22fd07&hm=b7e70294a3d302c9257a38c5722144c9092a4bf53a127170746fc97e3506a7ed&"
                                    },
                                    "description": null,
                                    "spoiler": false
                                }
                            }
                        ],
                        "accent_color": 3669815,
                        "spoiler": false
                    }
                ]
            }).then(() => messageChannel.set('token-won', true));
        }
        lastUser = message.author.id;

        if (!response.text) {
            react?.remove?.()?.catch?.(() => {});
            message.react('👋');
            const msg = await dbs.channels.saintlets.send({
                content: `<@&1449223667992105112> ${name} says \`${message.content}\`. They have been ${userWishes.get('history').map((msg, i, a) => i === (a.length -1) ? `**${msg.naughty}**` : msg.naughty).join(', ')}`.slice(0, 2000),
                allowedMentions: {
                    repliedUser: true,
                    users: [],
                    roles: ['1449223667992105112']
                }
            }).catch(err => err);
            if (msg instanceof Error) return console.error('could not make human request', msg);
            if (!logsChannel.has('wishes')) logsChannel.set('wishes', {});
            logsChannel.get('wishes')[msg.id] = {
                message: message.id,
                channel: message.channel.id,
                stamp: Date.now() + (24 * 60 * 60 * 1000)
            };
            logsChannel.flush();
            return;
        } 
        console.log('santa said "', response.text, '" to the wish "', wish, '"');
        respondSanta(message, ...response.text.split('; '));
        userWishes.flush();
        react?.remove?.()?.catch?.(() => {});
    }
};


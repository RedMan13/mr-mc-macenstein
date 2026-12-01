const rate = require('../statics/self-rating');

const interval = ((5 * 60) * 60) * 1000;
const rated = [];
let handleRated = null;
let time = null;
let autoPing = null;
let wasMajor = false;
module.exports = {
    name: 'messageCreate',
    once: false,
    global: true,
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        if (message.channelId !== dbs.config.channels.watchDog) return;
        if (autoPing) clearTimeout(autoPing);
        if (message.author.id === imports.client.user.id) {
            const jsonStart = message.content.indexOf('{');
            const jsonEnd = message.content.lastIndexOf('}');
            if (jsonStart <= -1) return;
            const meta = JSON.parse(message.content.slice(jsonStart, jsonEnd +1));
            const idx = rated.findIndex(v => v.id === meta.id);
            if (idx < 0) rated.push(meta);
            // if the meta we have is a lie, perpetuate it
            else if (!rated[idx].lie) rated.splice(idx, 1, meta);
            clearTimeout(handleRated);
            handleRated = setTimeout(() => {
                if (!rated.some(v => v.id === dbs.id)) rated.push({ id: dbs.id, rating: rate(message.createdTimestamp) });
                const usable = rated
                    .filter(host => host.rating.available > 0)
                    .sort((a,b) => a.rating.ping - b.rating.ping)
                    .sort((a,b) => b.rating.available - a.rating.available);
                dbs.major = rated.length <= 1 || usable[0].id === dbs.id;
                for (const command in dbs.commands) {
                    if ('aliasFor' in dbs.commands[command]) continue;
                    if (dbs.commands[command].work === 'all') { dbs.commands[command].enabled = true; continue; }
                    const bestId = usable.find(host => host.rating.commands.includes(command))?.id;
                    // if no one else is capable (i.e. no one else exists) then we must bear the given iregardless of capacity
                    const correctPlatform = dbs.commands[command].work === 'any' || dbs.commands[command].work === dbs.alias;
                    dbs.commands[command].enabled = (!bestId || bestId === dbs.id) && correctPlatform;
                }
                if (!wasMajor && dbs.major)

                if (wasMajor !== dbs.major) {
                    if (dbs.major) {
                        dbs.database.clearAll();
                        console.log('This bot is handling events.');
                        dbs.channels.console.send(`${dbs.alias} is now major`);
                        return;
                    }
                    console.log('This bot will nolonger handle events.');
                }
                wasMajor = dbs.major;

                console.log('The following commands are enabled: ', Object.entries(dbs.commands).filter(([n, command]) => command.enabled).map(n => n[0]));
                rated.splice(0, rated.length);
            }, 3000);
            autoPing = setTimeout(() => dbs.channels.watchDog.send(`${JSON.stringify({ id: dbs.id, rating })}`), interval);
        }
        if (message.author.id !== dbs.config.users.gabriel) return;
        if (time) clearTimeout(time);
        if (dbs.lost) {
            dbs.lost = false;
            console.log('Watch-dog signal reappeared!');
        }

        const rating = rate(message.createdTimestamp);
        message.reply(`Hello gabriel! i am ${JSON.stringify({ id: dbs.id, rating })}`);
        rated.splice(0, rated.length);

        time = setTimeout(() => {
            message.reply('Gabriel? you there?');
            console.log('Lost watch-dog signal.');
            dbs.lost = true;
        }, interval);
    }
};


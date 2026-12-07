const fs = require('fs');
const path = require('path');
const SmallLanguageModel = require('../statics/luigi-model.js');

const ranDirect = !dbs;
if (ranDirect) globalThis.dbs = {
    onNewData: {},
    trainingData: fs.readFileSync(path.resolve(__dirname, '../assets/samples.txt'), 'utf8')
}

const model = new SmallLanguageModel('\n');
model.divider = /\s+|(?=[^a-z0-9])|(?<=[^a-z0-9])(?=[a-z0-9]|\s)/gi;
const modelPath = path.resolve(__dirname, '../assets/model.json');
if (fs.existsSync(modelPath))
    model.load(JSON.parse(fs.readFileSync(modelPath, 'utf8')));
model.feed(dbs.trainingData, model.divider, ranDirect);

dbs.onNewData['markov'] = data => model.feed(data);
if (ranDirect) {
    setInterval(() => {
        const mass = model.save();
        fs.writeFile(modelPath, JSON.stringify(mass), () => {});
    }, 2000);
}

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'slm',
    aliases: ['ai', 'small-model'],
    category: 'hidden',
    sDesc: 'Some bullshit ai.',
    lDesc: 'Uses the messages in <#1490146686776119497> to generate nonsense, like markov but with more extensive comprehension.',
    work: 'any',
    args: [
        {
            type: 'any',
            name: 'words',
            required: false,
            desc: 'Sets the twenty "words" the model should start with.'
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        const chunks = message.args.split(model.divider);
        if (chunks.length < 20) return message.reply(`You must provide twenty words, ${chunks.length} is not enough! The model has no idea what to do with any less.`);
        message.reply({
            content: model.generate(chunks, ' ').slice(0, 2000),
            allowedMentions: {
                parse: [],
                roles: [],
                users: [],
                repliedUser: true
            }
        })
    },
};

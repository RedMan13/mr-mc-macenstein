const fs = require('fs');
const path = require('path');
const SmallLanguageModel = require('../statics/luigi-model.js');

const model = new SmallLanguageModel('\n');
model.divider = / +|(?=[^a-z0-9])|(?<=[^a-z0-9])(?=[a-z0-9]|\s)/gi;
const modelPath = path.resolve(__dirname, '../assets/model.json');
const samplesPath = path.resolve(__dirname, '../assets/samples.txt');
if (fs.existsSync(modelPath))
    model.load(JSON.parse(fs.readFileSync(modelPath, 'utf8')));
model.feed(fs.readFileSync(samplesPath, 'utf8'), model.divider, process.argv[2] === 'train');

setInterval(() => {
    const mass = model.save();
    fs.writeFile(modelPath, JSON.stringify(mass), () => {});
}, 2000);

if (process.send) {
    process.send({ t: 'ready' });
    /** @param {{ t: string, content?: string }} */
    process.on('message', data => {
        switch (data.t) {
        case 'request':
            const res = model.generate(data.content, ' ');
            process.send({ t: 'completion', content: res });
            break;
        case 'train':
            model.feed(fs.readFileSync(samplesPath, 'utf8'), model.divider, true);
            break;
        }
    })
}
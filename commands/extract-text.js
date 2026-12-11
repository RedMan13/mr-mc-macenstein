const { AttachmentBuilder } = require('discord.js');
const { Canvas, loadImage } = require('../statics/canvas');
const { createWorker } = require('tesseract.js');

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'extract-text',
    category: 'image processing',
    sDesc: 'extracts the text from an image',
    lDesc: 'Uses the tesseract library to extract the text contained within an image.',
    work: 'any',
    args: [],

    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        const files = await imports.fetchTargetImages(message, 10);

        const worker = await createWorker('eng');
        const results = await Promise.all(files.map(async file => worker.recognize(file.data, {}, { text: true, blocks: true })));
        worker.terminate();

        const json = {
            flags: ['IsComponentsV2'],
            files: [],
            components: [] 
        };
        const canvas = new Canvas(0,0);
        const ctx = canvas.getContext('2d');
        const images = await Promise.all(files.map(file => loadImage(file.data)));
        for (let i = 0; i < results.length; i++) {
            canvas.width = images[i].width;
            canvas.height = images[i].height;
            ctx.drawImage(images[i], 0,0);
            for (const block of results[i].data.blocks) {
                ctx.lineWidth = 1;
                ctx.strokeStyle = '#228b22';
                ctx.fillStyle = '#228b2248';
                ctx.beginPath();
                ctx.rect(block.bbox.x0, block.bbox.y0, block.bbox.x1 - block.bbox.x0, block.bbox.y1 - block.bbox.y0);
                ctx.fill();
                ctx.stroke();

                ctx.strokeStyle = 'white';
                for (const paragraph of block.paragraphs) {
                    for (const line of paragraph.lines) {
                        ctx.moveTo(line.baseline.x0, line.baseline.y0);
                        ctx.lineTo(line.baseline.x1, line.baseline.y1);
                    }
                }
                ctx.stroke();
            }

            const attachment = new AttachmentBuilder(await canvas.toBuffer(), { name: `result_${i}.png` });
            attachment.id = i;
            json.files.push(attachment);
            json.components.push(<container>
                <text>{results[i].data.text.slice(0, 4000)}</text>
                <media>
                    <image src={`attachment://${attachment.name}`}/>
                </media>
            </container>)
        }

        message.reply(json);
    },
};

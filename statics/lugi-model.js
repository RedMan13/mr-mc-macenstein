const Markov = require('./markovinator');
const NeuralModel = require('./neural-model');

class SmallLanguageModel extends Markov {
    /** @type {NeuralModel} */
    model = null;
    chunks = [];
    constructor(finisher) {
        super(null, finisher);
        this.model = NeuralModel.newRandomModel(77, 77, 20, 1);
    }

    save() { return this.model.mass; }
    load(mass) {
        this.model.mass = mass;
        this.model.previousMass = mass;
    }

    feed(text, divider = this.divider, train = true) {
        this.divider = divider;
        const data = text.split(divider)
            .filter(Boolean)
            .filter(chunk => !this.isCensored(chunk))
            .map(chunk => chunk.toLowerCase());
        
        data.forEach((chunk, i) => {
            this.chunks.push(chunk);
            this.totalChances++;
            this.chances[chunk] ??= { chars: Object.create(null), total: 0 };
            this.chars[chunk] ??= 0;
            this.chars[chunk]++;
            if (data[i +1]) {
                const next = data[i +1].toLowerCase();
                this.chances[chunk].chars[next] ??= 0;
                this.chances[chunk].chars[next]++;
                this.chances[chunk].total++;
            }
        });

        if (train) {
            let i = 0;
            async function stepTraining() {
                if (i >= data.length) return;
                console.log('  Begining training block...', i);
                const conditions = data
                    .slice(i, i +1000)
                    .map(chunk => this.chunks.indexOf(chunk))
                    .reduce((c,v,i,a) => (c.push(a.slice(i, i +21)), c), []);
                i += 1000;
                
                await this.model.train(
                    conditions,
                    ([result], i) => typeof result === 'number' && !isNaN(result) 
                        ? Math.abs(result - conditions[i].at(-1)) / this.chunks.length 
                        : 0
                );
                console.log('  Finished training block.', i);
                setImmediate(stepTraining.bind(this))
            }; stepTraining.bind(this)();
        }
    }
    findNext(chunks) {
        const verbs = chunks.map(chunk => this.chunks.indexOf(chunk)).slice(-20);
        const [result] = this.model.evaluate(verbs);

        return this.chunks[Math.floor(result)] ?? this.makeStarter();
    }
    generate(starter = '', divider = this.divider) {
        let failedToFind = false;
        if (starter) {
            starter = starter.split(this.divider).at(-1);
            starter = this.findWord(starter);
            if (!starter) failedToFind = true;
        }
        if (!starter) starter = this.makeStarter();
        const history = [starter];
        let count = 0;
        while (count < 1000) {
            history.push(this.findNext(history));
            count++;
        }
        if (failedToFind) history.push('\n-# The provided starting chunk could not be found!');
        
        const acc = history.join(divider);
        let offset = 0;
        let match;
        while (match = this.isCensored(acc)) {
            const end = match.index + match[0].length;
            acc = acc.slice(0, match.index) + acc.slice(end);
            offset -= match[0].length;
        }

        return acc;
    }
}

module.exports = SmallLanguageModel;
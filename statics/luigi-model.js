const Markov = require('./markovinator');
const NeuralModel = require('./neural-model');

class SmallLanguageModel extends Markov {
    /** @type {NeuralModel} */
    model = null;
    chunks = [];
    constructor(finisher) {
        super(null, finisher);
        this.model = NeuralModel.newRandomModel(77, 50, 20, 1);
    }

    save() { return this.model.mass; }
    load(mass) {
        this.model.mass = mass;
        this.model.previousMass = mass;
    }

    async feed(text, divider = this.divider, train = true) {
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
        });

        if (train) {
            for (let i = 0; i < data.length; i += 20) {
                const conditions = [data
                    .slice(i, i +21)
                    .map(chunk => this.chunks.indexOf(chunk))];
                this.model.train(
                    conditions,
                    ([result], i) => -Math.abs(result - conditions[i].at(-1)),
                    -1
                );
            }
        }
    }
    findNext(chunks) {
        const verbs = chunks.map(chunk => this.chunks.indexOf(chunk)).slice(-20);
        const [result] = this.model.evaluate(verbs);

        return this.chunks[Math.round(result)] ?? this.makeStarter();
    }
    generate(starter = '', divider = this.divider) {
        let failedToFind = false;
        if (starter) {
            if (typeof starter === 'string')
                starter = starter.split(this.divider);
            starter = starter
                .map(chunk => this.findWord(chunk))
                .filter(Boolean);
            starter = starter.length && starter; // falsify starter if its length is tooo small
            if (!starter) failedToFind = true;
        }
        if (!starter) starter = [this.makeStarter()];
        const history = [...starter];
        for (let i = history.length; i < 20; i++)
            history[i] = this.chunks.indexOf('\n');
        let lastWord = null;
        let count = 0;
        while (count < 8) {
            const gen = this.findNext(history);
            history.push(gen);
            if (gen.endsWith(this.finisher)) break;
            if (gen === lastWord) count++;
            if (gen !== lastWord) count = 0;
            lastWord = gen;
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
class Markov {
    divider = '';
    finisher = '';
    chances = Object.create(null);
    chars = {};
    totalChances = 0;
    layerCount = 0;
    /** @type {{ exception: boolean, match: RegExp }[]} */
    censorRules = [];

    constructor(layers, finisher) {
        this.layerCount = layers;
        this.finisher = finisher;
    }

    feed(text, divider = this.divider, joiner = this.divider) {
        this.divider = divider;
        const data = text.split(divider);

        data.forEach((char, i) => {
            if (!char) return;
            if (this.isCensored(char)) return;
            this.totalChances++;
            char = char.toLowerCase();
            this.chances[char] ??= new Array(this.layerCount).fill(0)
                .map(() => ({ chars: Object.create(null), total: 0 }));
            this.chars[char] ??= 0;
            this.chars[char]++;
            if (data[i +1]) {
                for (let j = 0; j < this.layerCount; j++) {
                    const next = data.slice(i +1, i + j +2).join(joiner).toLowerCase();
                    this.chances[char][j].chars[next] ??= 0;
                    this.chances[char][j].chars[next]++;
                    this.chances[char][j].total++;
                }
            }
        });
    }
    findWord(word) {
        word = word.toLowerCase();
        if (!this.chances[word]) {
            let proximity = Infinity;
            let best;
            for (const char in this.chars) {
                if (!char.includes(word)) continue;
                if ((char.length - word.length) > proximity) continue;
                proximity = char.length - word.length;
                best = char;
            }
            if (!best) return;
            word = best;
        }
        return word;
    }

    makeStarter() {
        let attempts = 100;
        do {
            if (attempts <= 0) return;
            const pick = Math.floor(Math.random() * this.totalChances);
            let level = 0;
            for (const char in this.chars) {
                level += this.chars[char];
                if (this.isCensored(char)) continue;
                if (!char || char.endsWith(this.finisher)) continue;
                if (pick < level) return char;
            }
            attempts--;
        } while (true)
    }
    isCensored(chunk) {
        let matched = false;
        for (let i = 0; i < this.censorRules.length; i++) {
            matched = this.censorRules[i].match.exec(chunk);
            if (this.censorRules[i].exception && matched) return false;
            if (matched) break;
        }
        return matched;
    }
    findNext(chunks, divider) { 
        for (let i = Math.min(this.layerCount, chunks.length) -1; i >= 0; i--) {
            const ref = Math.min((this.layerCount -1) - i, chunks.length -1);
            const chance = this.chances[chunks[ref]][i];
            const valueChars = ref +1 < chunks.length
                ? Object.entries(chance.chars)
                    .filter(ent => ent[0].startsWith(chunks.slice(ref +1).join(divider)))
                : Object.entries(chance.chars)
            const total = valueChars.reduce((c,v) => c + v[1], 0);
            const pick = Math.random() * total;
            if (pick < 0 || pick > total) return '\n';

            let level = 0;
            for (const [char, value] of valueChars) {
                level += value;
                if (this.isCensored(char)) continue;
                // if (!canEnd && char.includes(this.finisher)) continue;
                if (pick < level) return char.split(this.divider).at(-1);
            }
        }
        return this.makeStarter();
    }
    generate(starter, minimum = 20, divider = this.divider) {
        let failedToFind = false;
        let acc = '';
        if (typeof starter === 'string') starter = starter.split(this.divider).filter(Boolean);
        if (starter?.length) {
            acc = starter.join(divider);
            starter = starter
                .map(chunk => this.findWord(chunk))
                .filter(Boolean);
            if (!starter.length) failedToFind = true;
        }
        if (!starter?.length) acc = starter = [this.makeStarter()];
        const history = [...starter];
        let count = 0;
        while ((!history.at(-1).includes(this.finisher) && count < 1000)) {
            const char = this.findNext(history, divider);
            history.push(char);
            if (history.length > this.layerCount) history.shift();
            if (!this.chances[char]) break;
            acc += divider + char;
            count++;
        }
        if (failedToFind) acc += '\n-# The provided starting chunk could not be found!';
        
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

module.exports = Markov;

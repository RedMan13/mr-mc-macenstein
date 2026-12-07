class NeuralModel {
    /**
     * Produces an entirely random model with some specific number of neurons
     * @param {number} totalCount How many neurons to create
     * @param {number} inputCount How many inputs/conditions the network consumes
     * @param {number} outputCount How many outputs the network produces
     */
    static newRandomModel(width, height, inputCount, outputCount) {
        const neurons = [[]];
        for (let i = 0; i < inputCount; i++) {
            neurons.at(-1).push([]);
            for (let j = 0; j < height; j++)
                neurons.at(-1).at(-1).push({ to: j, weight: 1 / height });
        }
        for (let j = 0; j < width; j++) {
            neurons.push([]);
            for (let i = 0; i < height; i++) {
                neurons.at(-1).push([]);
                for (let k = 0; k < height; k++)
                    neurons.at(-1).at(-1).push({ to: k, weight: Math.random() });
            }
        }
        neurons.push([]);
        for (let i = 0; i < height; i++) {
            neurons.at(-1).push([]);
            for (let j = 0; j < outputCount; j++)
                neurons.at(-1).at(-1).push({ to: j, weight: 1 / outputCount });
        }
        neurons.push([]);
        for (let i = 0; i < outputCount; i++)
            neurons.at(-1).push([]);
        return new NeuralModel(neurons);
    }

    /** @type {{ to: number, weight: number }[][][]} */
    previousMass = [];
    /** @type {{ to: number, weight: number }[][][]} */
    mass = [];

    cacheValid = false;
    constructor(mass) {
        this.mass = mass;
        this.previousMass = mass;
    }

    /**
     * Trains this given model on some set of conditions, given a certain training evaluation.
     * @param {number[][]} conditions What input conditions to train against
     * @param {(result: number[], idx?: number, conditions?: number[][]) => number} scale The scaling rating function for each output.
     * @param {number} [passes=.5] At what point is the model considered "ideal"
     */
    train(conditions, scale, idealRating = .7, idealDeviation = .2) {
        let lastAvg = NaN;
        let lastSd = 1;
        while (true) {
            const evaluations = conditions
                .map(condition => this.evaluate(condition))
                .map(scale);
            const avg = evaluations.reduce((c,v) => c + v, 0) / evaluations.length;
            const sd = evaluations.reduce((c,v) => c + Math.abs(v - avg), 0) / evaluations.length;
            
            if (avg > idealRating && sd < idealDeviation) break;
            if (isNaN(lastAvg)) {
                lastAvg = avg;
                lastSd = sd;
            }

            const rejected = avg < lastAvg;
            // the changes were detrimental, remove them
            if (rejected) {
                this.mass = this.previousMass;
            } else {
                lastAvg = avg;
                lastSd = sd;
            }
            
            this.previousMass = structuredClone(this.mass);
            const maxLayerHeight = Math.max(...this.mass.map(layer => layer.length));
            const changePush = (Math.abs(1- (lastAvg / idealRating)) + lastSd) * this.mass.length * maxLayerHeight;
            for (let i = 0; i < changePush; i++) {
                const layer = Math.floor(Math.random() * (this.mass.length -2)) +1;
                const neuron = Math.floor(Math.random() * this.mass[layer].length);

                const act = Math.floor(Math.random() * 9);
                switch (act) {
                // case 0: // add connection
                //     this.mass[layer][neuron].push({
                //         to: Math.floor(Math.random() * this.mass[layer +1].length),
                //         weight: Math.random()
                //     });
                //     break;
                case 1: { // change weight value
                    const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                    this.mass[layer][neuron][link].weight = (Math.random() * 2) - 1;
                    break;
                }
                // case 2: { // move connection
                //     const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                //     this.mass[layer][neuron][link].to = Math.floor(Math.random() * this.mass[layer +1].length);
                //     break;
                // }
                // case 3: { // remove connection
                //     if (this.mass[layer][neuron].length <= 1) break;
                //     const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                //     this.mass[layer][neuron].splice(link, 1);
                //     break;
                // }
                // case 4: // add neuron
                //     this.mass[layer].push([]);
                //     for (let k = 0; k < maxLayerHeight; k++)
                //         this.mass[layer].at(-1).push({ to: k, weight: 1 });
                //     break;
                // case 5: // delete neuron
                //     if (this.mass[layer].length <= 1) break;
                //     this.mass[layer].splice(neuron, 1);
                //     break;
                // case 6: // add layer
                //     this.mass.splice(layer, 0, []);
                //     break;
                // case 7: // delete layer
                //     this.mass.splice(layer, 1);
                //     break;
                default:
                case 8: break;
                }
            }
            this.cacheValid = false;
            console.log(`  ${!rejected ? 'Accepted' : 'Rejected'} model test came too avg`, `${avg}`, 'sd', `${sd}`);
        }
    }
    /**
     * Passes some inputs to the network and runs it.
     * @param {number[]} condition Some given input conditions
     * @returns {number[]} The networks decided output
     */
    evaluate(condition) {
        const outputSize = Math.max(...this.mass.map(layer => layer.length));
        const inputLength = this.mass[0].length;
        const outputLength = this.mass.at(-1).length;

        let input = new Float32Array(inputLength);
        for (let i = 0; i < condition.length; i++)
            input[i] = condition[i] || 0;
        for (let i = 0; i < this.mass.length -1; i++)
            input = this.mass[i]
                .flatMap((neuron,i) => neuron.map(link => ({ to: link.to, value: input[i] * link.weight })))
                .reduce((c,v) => (c[v.to] = (c[v.to] + v.value) / 2, c), new Float32Array(outputSize));

        return input.slice(0, outputLength);
    }
}

module.exports = NeuralModel;
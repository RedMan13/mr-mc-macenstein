const fs = require('fs');
const path = require('path');
const cl = require('./cl-quickstart');

const { context, device } = cl.quickStart();
const queue = cl.createCommandQueue(context, device);
const program = cl.createProgramWithSource(context, fs.readFileSync(path.resolve(__dirname, './neuron-pipeline.cl'), 'utf8'));
cl.buildProgram(program);
const kernel = cl.createKernel(program, 'evaluate');

function randomExcluding(num, range) {
    const val = Math.random() * (range -1);
    if (val >= num) return val +1;
    return val;
}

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
                neurons.at(-1).at(-1).push({ to: j, weight: (Math.random() * 2) -1 });
        }
        for (let j = 0; j < width; j++) {
            neurons.push([]);
            for (let i = 0; i < height; i++) {
                neurons.at(-1).push([]);
                for (let k = 0; k < height; k++)
                    neurons.at(-1).at(-1).push({ to: k, weight: (Math.random() * 2) -1 });
            }
        }
        neurons.push([]);
        for (let i = 0; i < height; i++) {
            neurons.at(-1).push([]);
            for (let j = 0; j < outputCount; j++)
                neurons.at(-1).at(-1).push({ to: j, weight: (Math.random() * 2) -1 });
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
        this.generateCommutator();
    }
    generateCommutator() {
        const maxLayerHeight = Math.max(...this.mass.map(layer => layer.length));
        if (this.cacheValid) return maxLayerHeight;
        const maxLinksLength = Math.max(...this.mass.map(layer => layer.flat().length));

        if (this.layerBuffer) cl.releaseMemObject(this.layerBuffer);
        if (this.linksBuffer) cl.releaseMemObject(this.linksBuffer);

        if (this.inputBuffer) cl.releaseMemObject(this.inputBuffer);
        if (this.countingBuffer) cl.releaseMemObject(this.countingBuffer);
        if (this.outputBuffer) cl.releaseMemObject(this.outputBuffer);

        this.layerBuffer = cl.createBuffer(context, cl.MEM_READ_ONLY, maxLayerHeight * 2 * 4);
        this.linksBuffer = cl.createBuffer(context, cl.MEM_READ_ONLY, maxLinksLength * 2 * 4);

        this.inputBuffer = cl.createBuffer(context, cl.MEM_READ_ONLY, maxLayerHeight * 4);
        this.countingBuffer = cl.createBuffer(context, cl.MEM_READ_WRITE, maxLayerHeight * 4);
        this.outputBuffer = cl.createBuffer(context, cl.MEM_READ_WRITE, maxLayerHeight * 4);

        let a = 0;
        cl.setKernelArg(kernel, a++, 'char*', this.layerBuffer);
        cl.setKernelArg(kernel, a++, 'char*', this.linksBuffer);
        cl.setKernelArg(kernel, a++, 'float*', this.inputBuffer);
        cl.setKernelArg(kernel, a++, 'int*', this.countingBuffer);
        cl.setKernelArg(kernel, a++, 'float*', this.outputBuffer);

        this.cacheValid = true;
        return maxLayerHeight;
    }
    /**
     * Encodes and enqueues all the necessary kernel args
     * @param {number} layer The layer to include
     * @param {Float32Array} input The input data to supply
     */
    encodeToArguments(layer, input) {
        const linksBuffer = Buffer.alloc(this.mass[layer].reduce((c,v) => c + v.length, 0) * 2 * 4);
        const layerBuffer = Buffer.alloc(this.mass[layer].length * 2 * 4);
        let args = 0;
        for (let i = 0; i < this.mass[layer].length; i++) {
            layerBuffer.writeInt32LE(args, i * 2 * 4);
            layerBuffer.writeInt32LE(this.mass[layer][i].length, (i * 2 * 4) +4);
            for (let j = 0; j < this.mass[layer][i].length; j++) {
                linksBuffer.writeInt32LE(this.mass[layer][i][j].to, args * 2 * 4);
                linksBuffer.writeFloatLE(this.mass[layer][i][j].weight, (args * 2 * 4) +4);
                args++;
            }
        }

        cl.enqueueWriteBuffer(queue, this.linksBuffer, true, 0, linksBuffer.length, linksBuffer);
        cl.enqueueWriteBuffer(queue, this.layerBuffer, true, 0, layerBuffer.length, layerBuffer);
        cl.enqueueWriteBuffer(queue, this.inputBuffer, true, 0, input.byteLength, input);
    }

    /**
     * Trains this given model on some set of conditions, given a certain training evaluation.
     * @param {number[][]} conditions What input conditions to train against
     * @param {(result: number[], idx?: number, conditions?: number[][]) => number} scale The scaling rating function for each output.
     * @param {number} [passes=.5] At what point is the model considered "ideal"
     */
    train(conditions, scale, idealRating = .7, idealDeviation = .2) {
        return new Promise(resolve => {
            let lastAvg = 0;
            let lastSd = 1;
            const int = setInterval(() => {
                const evaluations = conditions
                    .map(condition => this.evaluate(condition))
                    .map(scale);
                const avg = evaluations.reduce((c,v) => c + v, 0) / evaluations.length;
                const sd = Math.abs(evaluations.reduce((c,v) => c + (v - avg), 0) / evaluations.length);
                
                if (avg > idealRating && sd < idealDeviation)
                    return resolve(clearInterval(int));
                const rejected = sd > lastSd || avg < lastAvg;
                // the changes were detrimental, remove them
                if (rejected) {
                    this.mass = this.previousMass;
                } else {
                    lastAvg = avg;
                    lastSd = sd;
                }
                
                this.previousMass = structuredClone(this.mass);
                const maxLayerHeight = Math.max(...this.mass.map(layer => layer.length));
                const changePush = ((1- lastAvg) + lastSd) * this.mass.length * maxLayerHeight;
                for (let i = 0; i < changePush; i++) {
                    const layer = Math.floor(Math.random() * (this.mass.length -2)) +1;
                    const neuron = Math.floor(Math.random() * this.mass[layer].length);

                    const act = Math.floor(Math.random() * 10);
                    switch (act) {
                    case 0: // add connection
                        this.mass[layer][neuron].push({
                            to: Math.floor(Math.random() * this.mass[layer +1].length),
                            weight: Math.random()
                        });
                        break;
                    case 1: { // add weight value
                        const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                        this.mass[layer][neuron][link].weight += 0.1;
                        break;
                    }
                    case 2: { // remove weight value
                        const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                        this.mass[layer][neuron][link].weight -= 0.1;
                        break;
                    }
                    case 3: { // move connection
                        const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                        this.mass[layer][neuron][link].to = Math.floor(Math.random() * this.mass[layer +1].length);
                        break;
                    }
                    case 4: { // remove connection
                        if (this.mass[layer][neuron].length <= 1) break;
                        const link = Math.floor(Math.random() * this.mass[layer][neuron].length);
                        this.mass[layer][neuron].splice(link, 1);
                        break;
                    }
                    // case 5: // add neuron
                    //     this.mass[layer].push([
                    //         { to: Math.floor(Math.random() * this.mass[layer +1].length), weight: Math.random() },
                    //         { to: Math.floor(Math.random() * this.mass[layer +1].length), weight: Math.random() },
                    //         { to: Math.floor(Math.random() * this.mass[layer +1].length), weight: Math.random() }
                    //     ]);
                    //     break;
                    // case 6: // delete neuron
                    //     if (neuron.input >= 0 || neuron.output >= 0) break;
                    //     this.mass[layer].splice(neuron, 1);
                    //     for (let i = 0; i < this.mass[layer -1].length; i++) {
                    //         for (let j = 0; j < this.mass[layer -1][i].length; j++) {
                    //             const { to } = this.mass[layer -1][i][j];
                    //             if (to < this.mass[layer].length) continue;
                    //             this.mass[layer -1][i].splice(i, 1);
                    //         }
                    //     }
                    //     break;
                    // case 7:
                    //     this.mass.splice(layer, 0, []);
                    //     for (let i = 1; i < height; i++)
                    //         this.mass.at(-1).push([
                    //             { to: Math.floor(Math.random() * height), weight: (Math.random() * 2) -1 },
                    //             { to: Math.floor(Math.random() * height), weight: (Math.random() * 2) -1 },
                    //             { to: Math.floor(Math.random() * height), weight: (Math.random() * 2) -1 }
                    //         ]);
                    //     break;
                    // case 8:
                    //     this.mass.splice(layer, 1);
                    //     for (let i = 0; i < this.mass[layer -1].length; i++) {
                    //         for (let j = 0; j < this.mass[layer -1][i].length; j++) {
                    //             const { to } = this.mass[layer -1][i][j];
                    //             if (to < this.mass[layer].length) continue;
                    //             this.mass[layer -1][i].splice(i, 1);
                    //         }
                    //     }
                    //     break;
                    default:
                    case 9: break;
                    }
                }
                this.cacheValid = false;
                console.log(`    ${!rejected ? 'Accepted' : 'Rejected'} model test came too avg`, `${avg}`, 'sd', `${sd}`, `(from size ${this.previousMass.length} to ${this.mass.length})`);
            }, 0);
        });
    }
    /**
     * Passes some inputs to the network and runs it.
     * @param {number[]} condition Some given input conditions
     * @returns {number[]} The networks decided output
     */
    evaluate(condition) {
        const outputSize = this.generateCommutator();
        const inputLength = this.mass[0].length;
        const outputLength = this.mass.at(-1).length;

        let input = new Float32Array(inputLength);
        for (let i = 0; i < condition.length; i++)
            input[i] = condition[i] || 0;
        for (let i = 0; i < this.mass.length -1; i++) {
            const countingState = new Int32Array(outputSize);
            const outputState = new Float32Array(outputSize);

            this.encodeToArguments(i, input);
            cl.enqueueWriteBuffer(queue, this.countingBuffer, true, 0, countingState.byteLength, countingState);
            cl.enqueueNDRangeKernel(queue, kernel, 1, null, [this.mass[i].length]);
            cl.enqueueReadBuffer(queue, this.countingBuffer, true, 0, countingState.byteLength, countingState);
            cl.enqueueReadBuffer(queue, this.outputBuffer, true, 0, outputState.byteLength, outputState);

            input = outputState.map((value, i) => value / (countingState[i] || 1));
        }

        return input.slice(0, outputLength);
    }
}

module.exports = NeuralModel;
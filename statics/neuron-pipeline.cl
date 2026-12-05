struct Neuron {
    int pointer;
    int length;
};
struct Link {
    int pointer;
    float weight;
};

kernel void evaluate(
    global struct Neuron* mass, 
    global struct Link* links,

    global float* inputValues,
    global int* outputCounts,
    global float* outputValues
) {
    size_t i = get_global_id(0);

    int off = mass[i].pointer;
    for (int j = 0; j < mass[i].length; j++) {
        outputValues[links[off + j].pointer] = inputValues[i] * links[off + j].weight;
        outputCounts[links[off + j].pointer] = outputCounts[links[off + j].pointer] + 1;
    }
}
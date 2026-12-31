// Only serve the files needed for on-device OCR. Images never leave the phone.
const scanner = new Map([
  ['tesseract.min.js', 'tesseract.js/dist/tesseract.min.js'],
  ['worker.min.js', 'tesseract.js/dist/worker.min.js'],
  ['eng.traineddata.gz', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'],
]);
for (const variant of ['', '-simd', '-relaxedsimd']) {
  const name = 'tesseract-core' + variant + '-lstm.wasm.js';
  scanner.set(name, 'tesseract.js-core/' + name);
}

module.exports=scanner

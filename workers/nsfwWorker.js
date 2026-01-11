const { parentPort } = require('worker_threads');
const tf = require('@tensorflow/tfjs');
const nsfwjs = require('nsfwjs');
const sharp = require('sharp');

let nsfwModel;

// モデルのロード
async function loadModels() {
    if (!nsfwModel) {
        // 別のスレッドで動くため、バックエンドが初期化されているか確認
        await tf.ready();
        nsfwModel = await nsfwjs.load();
        console.log('AI Model (NSFWJS) loaded in worker');
    }
}

parentPort.on('message', async (data) => {
    const { buffer, type } = data;

    try {
        await loadModels();

        // sharpを使用して画像をRGBAのRawデータに変換
        const { data: pixels, info } = await sharp(buffer)
            .removeAlpha() // アルファチャンネルを削除
            .raw()
            .toBuffer({ resolveWithObject: true });

        // Tensorに変換 [height, width, channels]
        const imageTensor = tf.tensor3d(new Uint8Array(pixels), [info.height, info.width, 3]);

        // NSFW検出のみ実行
        const nsfwPredictions = await nsfwModel.classify(imageTensor);

        imageTensor.dispose(); // メモリ解放

        parentPort.postMessage({
            success: true,
            nsfwPredictions
        });
    } catch (error) {
        console.error('AI Worker error:', error);
        parentPort.postMessage({ success: false, error: error.message });
    }
});

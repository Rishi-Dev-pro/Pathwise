import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { constants, gzipSync } from 'node:zlib';

const source = new URL('../node_modules/browsercc/dist/', import.meta.url);
const target = new URL('../public/compiler/browsercc-0.1.1/', import.meta.url);
await mkdir(target, { recursive: true });
await cp(new URL('../node_modules/browsercc/LICENSE', import.meta.url), new URL('LICENSE-browsercc.txt', target));
await cp(new URL('../node_modules/@bjorn3/browser_wasi_shim/LICENSE-MIT', import.meta.url), new URL('LICENSE-WASI-shim.txt', target));

function cSysroot(tar) {
  const files = [];
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    const name = header.toString('utf8', 0, 100).split('\0')[0];
    if (!name) break;
    const size = Number.parseInt(header.toString('ascii', 124, 136), 8);
    if (!Number.isFinite(size)) throw new Error('Invalid BrowserCC sysroot entry.');
    const end = offset + 512 + Math.ceil(size / 512) * 512;
    if (!name.includes('/c++') && !/\/libc\+\+/.test(name)) files.push(tar.subarray(offset, end));
    offset = end;
  }
  return Buffer.concat([...files, Buffer.alloc(1024)]);
}

const assets = {};
for (const name of ['clang.js', 'lld.js', 'clang.wasm', 'lld.wasm', 'sysroot.tar']) {
  const destination = new URL(name.endsWith('.js') ? name : name + '.gz.bin', target);
  if (name.endsWith('.js')) {
    await cp(new URL(name, source), destination);
    assets[name] = (await readFile(destination)).byteLength;
  } else {
    await rm(new URL(name + '.gz', target), { force: true });
    let data = await readFile(new URL(name, source));
    if (name === 'sysroot.tar') data = cSysroot(data);
    const compressed = gzipSync(data, { level: constants.Z_BEST_SPEED });
    await writeFile(destination, compressed);
    assets[name + '.gz.bin'] = compressed.byteLength;
  }
}
await writeFile(new URL('sizes.json', target), JSON.stringify(assets, null, 2));
console.log('Browser C toolchain prepared (' + (Object.values(assets).reduce((a, b) => a + b, 0) / 1024 ** 2).toFixed(1) + ' MiB download).');

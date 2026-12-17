/* Minimal, dependency-free ZIP writer (STORE method — no compression).
   Everything in this project runs offline with no bundled third-party
   libraries beyond pdf.js/pdf-lib/jsPDF, so bundling a full deflate
   implementation just to zip a handful of already-compressed PNG/JPEG
   files isn't worth it — STORE keeps this under 100 lines and produces
   a standard ZIP any OS can open. */
(function (global) {
  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDateTime(date) {
    const time = ((date.getHours() & 0x1F) << 11) | ((date.getMinutes() & 0x3F) << 5) | ((date.getSeconds() >> 1) & 0x1F);
    const dosDate = (((date.getFullYear() - 1980) & 0x7F) << 9) | (((date.getMonth() + 1) & 0xF) << 5) | (date.getDate() & 0x1F);
    return { time, dosDate };
  }

  function u32(view, offset, value) { view.setUint32(offset, value, true); }
  function u16(view, offset, value) { view.setUint16(offset, value, true); }

  /**
   * files: [{ name: string, data: Uint8Array }]
   * returns: Blob (application/zip)
   */
  function createZip(files) {
    const encoder = new TextEncoder();
    const { time, dosDate } = dosDateTime(new Date());

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const data = file.data;
      const crc = crc32(data);

      const local = new DataView(new ArrayBuffer(30));
      u32(local, 0, 0x04034b50);       // local file header signature
      u16(local, 4, 20);               // version needed to extract
      u16(local, 6, 0);                // general purpose bit flag
      u16(local, 8, 0);                // compression method: STORE
      u16(local, 10, time);
      u16(local, 12, dosDate);
      u32(local, 14, crc);
      u32(local, 18, data.length);     // compressed size
      u32(local, 22, data.length);     // uncompressed size
      u16(local, 26, nameBytes.length);
      u16(local, 28, 0);               // extra field length
      localParts.push(new Uint8Array(local.buffer), nameBytes, data);

      const central = new DataView(new ArrayBuffer(46));
      u32(central, 0, 0x02014b50);     // central directory header signature
      u16(central, 4, 20);             // version made by
      u16(central, 6, 20);             // version needed to extract
      u16(central, 8, 0);
      u16(central, 10, 0);             // compression method: STORE
      u16(central, 12, time);
      u16(central, 14, dosDate);
      u32(central, 16, crc);
      u32(central, 20, data.length);
      u32(central, 24, data.length);
      u16(central, 28, nameBytes.length);
      u16(central, 30, 0);             // extra field length
      u16(central, 32, 0);             // file comment length
      u16(central, 34, 0);             // disk number start
      u16(central, 36, 0);             // internal file attributes
      u32(central, 38, 0);             // external file attributes
      u32(central, 42, offset);        // offset of local header
      centralParts.push(new Uint8Array(central.buffer), nameBytes);

      offset += local.byteLength + nameBytes.length + data.length;
    }

    const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
    const centralOffset = offset;

    const end = new DataView(new ArrayBuffer(22));
    u32(end, 0, 0x06054b50);           // end of central directory signature
    u16(end, 4, 0);
    u16(end, 6, 0);
    u16(end, 8, files.length);
    u16(end, 10, files.length);
    u32(end, 12, centralSize);
    u32(end, 16, centralOffset);
    u16(end, 20, 0);                   // comment length

    return new Blob([...localParts, ...centralParts, new Uint8Array(end.buffer)], { type: "application/zip" });
  }

  global.createZip = createZip;
})(window);

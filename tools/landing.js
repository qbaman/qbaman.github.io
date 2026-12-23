// Preserve old bookmarks to the former single-page utilities.
const toolsByHash = { '#qr': '/tools/qr/', '#image': '/tools/image/', '#colour': '/tools/colour/', '#json': '/tools/json/' };
location.replace(Object.hasOwn(toolsByHash, location.hash) ? toolsByHash[location.hash] : '/#tools');

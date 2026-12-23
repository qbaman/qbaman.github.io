// Preserve old bookmarks to the former single-page utilities.
const toolsByHash = { '#qr': '/tools/qr/', '#image': '/tools/image/', '#colour': '/tools/colour/', '#json': '/tools/json/' };
if (Object.hasOwn(toolsByHash, location.hash)) location.replace(toolsByHash[location.hash]);

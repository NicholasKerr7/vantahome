const { resolve } = require('node:path');
const { createMetroConfig } = require('../../scripts/create-metro-config');

const config = createMetroConfig(__dirname);
// The common controls, simulation, and fixtures live outside this workspace.
config.watchFolders.push(...['src', 'shared', 'assets'].map((dir) => resolve(__dirname, '../..', dir)));
// Only this standalone project loads loose comparison meshes and native materials.
config.resolver.assetExts.push('glb', 'filamat');
module.exports = config;

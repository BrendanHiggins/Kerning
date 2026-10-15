const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { DesktopBridge } = require('../dist/src/electron/desktop-bridge.js');

app.whenReady().then(async () => {
  console.log('App ready. Creating window...');
  const win = new BrowserWindow({ show: false });
  const bridge = new DesktopBridge(__dirname);
  const sample = bridge.loadSampleProject();

  console.log('Testing desktopBridge.saveProject directly...');
  const res1 = bridge.saveProject(sample, path.join(__dirname, '../output/test-direct.kerning'));
  console.log('Direct save result:', res1);

  console.log('Done testing.');
  app.quit();
});

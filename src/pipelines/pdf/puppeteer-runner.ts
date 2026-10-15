/**
 * FolioForge - Puppeteer Headless PDF Printer
 * 
 * Takes an HTML preview file rendered by PagedMediaHtmlGenerator, loads it in
 * headless Chromium with Paged.js, waits for pagedjs:rendered events, and prints
 * an exact-dimension press-ready PDF with print CSS page sizing.
 */

import * as fs from 'fs';
import * as path from 'path';

export interface PuppeteerPdfOptions {
  htmlFilePath: string;
  outputPdfPath: string;
  timeoutMs?: number;
  preferCSSPageSize?: boolean;
}

/**
 * Node script wrapper for Puppeteer PDF printing.
 * Can be executed via node or called programmatically if puppeteer is installed.
 */
export async function renderPdfWithPuppeteer(options: PuppeteerPdfOptions): Promise<string> {
  const {
    htmlFilePath,
    outputPdfPath,
    timeoutMs = 60000,
    preferCSSPageSize = true
  } = options;

  if (!fs.existsSync(htmlFilePath)) {
    throw new Error(`Input HTML file not found: ${htmlFilePath}`);
  }

  // Dynamic import of puppeteer to prevent failure if puppeteer is not yet installed
  let puppeteer: any;
  try {
    puppeteer = await import('puppeteer');
  } catch (err) {
    throw new Error(
      'Puppeteer is not installed in the current environment. ' +
      'Install it via "npm install puppeteer" or run the preview HTML directly in Google Chrome / Brave and choose "Print to PDF".'
    );
  }

  const browser = await (puppeteer.default || puppeteer).launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files']
  });

  try {
    const page = await browser.newPage();
    const fileUrl = `file://${path.resolve(htmlFilePath)}`;

    await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: timeoutMs });

    // Wait for Paged.js to complete page layout pagination
    await page.waitForFunction(
      () => {
        // Paged.js adds window.PagedPolyfill and finishes by emitting an event or setting pagedjs_pages
        const isRendered = (window as any).PagedPolyfill?.chunker?.rendered === true;
        const hasPages = document.querySelectorAll('.pagedjs_page').length > 0;
        return isRendered || hasPages;
      },
      { timeout: timeoutMs }
    );

    // Ensure output directory exists
    const outDir = path.dirname(outputPdfPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    await page.pdf({
      path: outputPdfPath,
      preferCSSPageSize: preferCSSPageSize,
      printBackground: true,
      displayHeaderFooter: false
    });

    return outputPdfPath;
  } finally {
    await browser.close();
  }
}

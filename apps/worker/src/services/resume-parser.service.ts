// Load extraction and resume records.
// Download resume using storageKey.
// Extract text from PDF/DOCX.
// Send extracted text to your LLM.
// Validate the LLM response using Zod.
// Save extracted text and structured data.
// Create application.score.requested outbox event.

import { type MessageEventInput } from '../../../../packages/schema/src/index';
import { prisma } from '../../../api/src/lib/prisma';
import { downloadFile } from '../infrastructure/storage';
import { PDFParse } from 'pdf-parse';
import { resumeInformationExtractor } from './resume-information-extractor';
import fs from "fs/promises";

async function parseResume(message: MessageEventInput) {
    const resumeId = message.payload.resumeId;
    let parser: PDFParse | null = null;

    try {
        // to select the storage key
        const result = await prisma.applicationResume.findFirst({
            where: {
                id: resumeId
            },
            select: {
                storageKey: true
            }
        });

        if (!result?.storageKey) {
            throw new Error("Storage key not found.");
        }

        const buffer = await downloadFile(result.storageKey);

        parser = new PDFParse({ data: buffer });

        // Extract clean text (with inline hyperlinks where available, no page joiner noise)
        const textResult = await parser.getText({
            parseHyperlinks: true,
            pageJoiner: ""
        });

        // Also extract all PDF link annotations so URLs behind icons/labels are preserved
        const infoResult = await parser.getInfo({ parsePageInfo: true });
        const seenLinks = new Set<string>();
        const links = infoResult.pages
            .flatMap((page) => page.links)
            .filter((link) => {
                const key = `${link.text}::${link.url}`;
                if (seenLinks.has(key)) return false;
                seenLinks.add(key);
                return true;
            });

        const extractedInput = {
            text: textResult.text.trim(),
            links
        };

        console.log('Extracted PDF pages:', textResult.total, '| Links found:', links.length);

        await fs.writeFile('text.txt', JSON.stringify(extractedInput, null, 2));
        console.log('Extracted input file created successfully!');

        // Send clean text + hyperlinks to LLM
        const llmResponse = await resumeInformationExtractor(extractedInput);

        const jsonString = JSON.stringify(llmResponse, null, 2);

        await fs.writeFile('user.json', jsonString);
        console.log("Parsed JSON file created successfully!");

        console.log('The LLM returned: ', jsonString);
    } catch (error) {
        console.error("ERROR: ", error);
        throw error;
    } finally {
        await parser?.destroy();
    }
}

export { parseResume };
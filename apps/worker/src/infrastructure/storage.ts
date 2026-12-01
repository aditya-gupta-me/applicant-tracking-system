/*
    For now this project uses local server storage to save, 
    and download the files (PDFs).
    Eventually, I'll move to object storage (i.e. S3/R2)
    (Written a human, not an AI agent)
*/

import { readFile } from "node:fs/promises"
import path from "node:path";
import 'dotenv/config';

async function downloadFile(storageKey: string) {
    try {
        const filePath = path.join(process.env.FILE_PATH, storageKey);

        const buffer = await readFile(filePath);

        return buffer;

    } catch(error) {
        console.error("ERROR: ", error);
        throw error;
    }
}

async function deleteFile(storageKey: string) {

}

export { downloadFile, deleteFile };
import 'dotenv/config';
import express from "express";
import multer from "multer";
import { Client } from "minio";
import cors from 'cors'
import mime from 'mime-types';
const app = express();
const upload = multer({ dest: 'uploads/' }); // Configure multer for temporary storage

// Replace with your Minio connection details
const minioClient = new Client({
    endPoint: 'storage.googleapis.com',
    accessKey: process.env.MINIO_ACCESSKEY,
    secretKey: process.env.MINIO_SECRETKEY
});


const bucketName = process.env.MINIO_RESOURCE_BUCKET; // Replace with your bucket name
app.use(cors());
app.get('/', async (req, res) => {
    res.send('up')
})
app.post('/upload', upload.single('file'), async (req, res) => {
    try {
        const { path } = req.body;
        const file = req.file;
        // Generate a unique filename (optional)
        let filename = Date.now() + '-' + file.originalname;
        if (path) {
            filename = `${path}/${filename}`;
        }
        // Get the MIME type based on the file extension
        const contentType = mime.lookup(file.originalname);

        // Prepare the upload options with the MIME type
        const metaData = { 'Content-Type': contentType };

        // Upload the file to Minio
        await minioClient.fPutObject(bucketName, filename, file.path,metaData);

        res.json({ message: 'File uploaded successfully!', filename: `${process.env.MINIO_RESOURCE_URL}/${process.env.MINIO_RESOURCE_BUCKET}/${filename}` });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error uploading file!' });
    }
});

app.listen({ port: 9090, host: '0.0.0.0' }, () => console.log('Server listening on port 9090'));
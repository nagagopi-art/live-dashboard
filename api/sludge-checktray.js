
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { pool } from '../interfaces/db/db_context.js';

export const sludgeChecktrayRouter = express.Router();

// ============================================
// BHARATH / NEXTVUE SLUDGE CHECK-TRAY API
// ============================================

const uploadDirectory = path.resolve('uploads/sludge-checktray');

fs.mkdirSync(uploadDirectory, { recursive: true });

// ============================================
// IMAGE UPLOAD CONFIGURATION
// ============================================

const storage = multer.diskStorage({
    destination: (_req, _file, callback) => {
        callback(null, uploadDirectory);
    },

    filename: (_req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        const filename =
            `sludge-${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`;

        callback(null, filename);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 10 * 1024 * 1024
    },

    fileFilter: (_req, file, callback) => {
        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'image/webp'
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            return callback(
                new Error('Only JPG, PNG and WEBP images are allowed')
            );
        }

        callback(null, true);
    }
});

// ============================================
// COMMON HELPERS
// ============================================

function sendError(res, error, status = 500) {
    console.error('Sludge Checktray API Error:', error);

    return res.status(status).json({
        success: false,
        message: error.message || 'Internal server error'
    });
}

function removeLocalImage(imageUrl) {
    if (!imageUrl) return;

    const filename = path.basename(imageUrl);
    const imagePath = path.join(uploadDirectory, filename);

    if (
        path.dirname(imagePath) === uploadDirectory &&
        fs.existsSync(imagePath)
    ) {
        fs.unlinkSync(imagePath);
    }
}

// ============================================
// 1. GET POND WATER COLORS
// GET /pond-water-colors
// ============================================

sludgeChecktrayRouter.get('/pond-water-colors', async (_req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name, description
            FROM bo.pond_water_color
            WHERE is_active = TRUE
            ORDER BY id
        `);

        return res.json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        return sendError(res, error);
    }
});

// ============================================
// 2. GET SLUDGE COLORS
// GET /sludge-colors
// ============================================

sludgeChecktrayRouter.get('/sludge-colors', async (_req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, name, description
            FROM bo.sludge_color
            WHERE is_active = TRUE
            ORDER BY id
        `);

        return res.json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        return sendError(res, error);
    }
});

// ============================================
// 3. UPLOAD SLUDGE OBSERVATION
// POST /observations
//
// multipart/form-data:
// farmId, pondId, sludgeColorId,
// comment, observedAt (optional), image
// ============================================

sludgeChecktrayRouter.post(
    '/observations',
    upload.single('image'),
    async (req, res) => {

        let uploadedFilePath = req.file?.path || null;

        try {
            const {
                farmId,
                pondId,
                sludgeColorId,
                comment,
                observedAt
            } = req.body;

            if (!farmId || !pondId || !sludgeColorId || !comment?.trim()) {
                return res.status(400).json({
                    success: false,
                    message: 'farmId, pondId, sludgeColorId and comment are required'
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'Sludge photograph is required'
                });
            }

            if (!/^\d+$/.test(String(sludgeColorId))) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid sludgeColorId'
                });
            }

            if (observedAt && Number.isNaN(Date.parse(observedAt))) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid observedAt date'
                });
            }

            const colorResult = await pool.query(
                `SELECT id
                 FROM bo.sludge_color
                 WHERE id = $1 AND is_active = TRUE`,
                [Number(sludgeColorId)]
            );

            if (colorResult.rowCount === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Selected sludge color does not exist or is inactive'
                });
            }

            const imageUrl =
                `/uploads/sludge-checktray/${req.file.filename}`;

            const result = await pool.query(
                `
                INSERT INTO bo.sludge_checktray_observations
                (
                    farm_id,
                    pond_id,
                    sludge_color_id,
                    image_url,
                    comment,
                    observed_at
                )
                VALUES (
                    $1, $2, $3, $4, $5,
                    COALESCE($6::timestamptz, CURRENT_TIMESTAMP)
                )
                RETURNING *
                `,
                [
                    String(farmId),
                    String(pondId),
                    Number(sludgeColorId),
                    imageUrl,
                    String(comment).trim(),
                    observedAt || null
                ]
            );

            uploadedFilePath = null;

            return res.status(201).json({
                success: true,
                message: 'Sludge observation uploaded successfully',
                data: result.rows[0]
            });

        } catch (error) {
            if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
                fs.unlinkSync(uploadedFilePath);
            }

            return sendError(res, error);
        }
    }
);

// ============================================
// 4. GET SLUDGE OBSERVATIONS
// GET /observations
//
// Query parameters:
// farmId, pondId, fromDate, toDate,
// limit, offset
// ============================================

sludgeChecktrayRouter.get('/observations', async (req, res) => {
    try {
        const {
            farmId,
            pondId,
            fromDate,
            toDate
        } = req.query;

        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 20, 1),
            100
        );

        const offset = Math.max(
            parseInt(req.query.offset, 10) || 0,
            0
        );

        const conditions = [];
        const values = [];

        if (farmId) {
            values.push(String(farmId));
            conditions.push(`o.farm_id = $${values.length}`);
        }

        if (pondId) {
            values.push(String(pondId));
            conditions.push(`o.pond_id = $${values.length}`);
        }

        if (fromDate) {
            if (Number.isNaN(Date.parse(fromDate))) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid fromDate'
                });
            }

            values.push(fromDate);
            conditions.push(`o.observed_at >= $${values.length}::date`);
        }

        if (toDate) {
            if (Number.isNaN(Date.parse(toDate))) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid toDate'
                });
            }

            values.push(toDate);
            conditions.push(
                `o.observed_at < ($${values.length}::date + INTERVAL '1 day')`
            );
        }

        if (fromDate && toDate && fromDate > toDate) {
            return res.status(400).json({
                success: false,
                message: 'fromDate cannot be after toDate'
            });
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

        const countResult = await pool.query(
            `
            SELECT COUNT(*) AS total
            FROM bo.sludge_checktray_observations o
            ${whereClause}
            `,
            values
        );

        const queryValues = [...values, limit, offset];

        const result = await pool.query(
            `
            SELECT
                o.id,
                o.farm_id,
                o.pond_id,
                o.sludge_color_id,
                c.name AS sludge_color_name,
                o.image_url,
                o.comment,
                o.observed_at,
                o.created_at,
                o.updated_at
            FROM bo.sludge_checktray_observations o
            JOIN bo.sludge_color c
                ON c.id = o.sludge_color_id
            ${whereClause}
            ORDER BY o.observed_at DESC, o.id DESC
            LIMIT $${queryValues.length - 1}
            OFFSET $${queryValues.length}
            `,
            queryValues
        );

        return res.json({
            success: true,
            count: result.rows.length,
            total: Number(countResult.rows[0].total),
            limit,
            offset,
            data: result.rows
        });

    } catch (error) {
        return sendError(res, error);
    }
});

// ============================================
// 5. GET ONE SLUDGE OBSERVATION
// GET /observations/:id
// ============================================

sludgeChecktrayRouter.get('/observations/:id', async (req, res) => {
    try {
        if (!/^\d+$/.test(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid observation ID'
            });
        }

        const result = await pool.query(
            `
            SELECT
                o.*,
                c.name AS sludge_color_name
            FROM bo.sludge_checktray_observations o
            JOIN bo.sludge_color c
                ON c.id = o.sludge_color_id
            WHERE o.id = $1
            `,
            [Number(req.params.id)]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Observation not found'
            });
        }

        return res.json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        return sendError(res, error);
    }
});

// ============================================
// 6. UPDATE SLUDGE OBSERVATION
// PUT /observations/:id
//
// Optional multipart fields:
// farmId, pondId, sludgeColorId,
// comment, observedAt, image
// ============================================

sludgeChecktrayRouter.put(
    '/observations/:id',
    upload.single('image'),
    async (req, res) => {

        let newImagePath = req.file?.path || null;

        try {
            const id = req.params.id;

            if (!/^\d+$/.test(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid observation ID'
                });
            }

            const existing = await pool.query(
                `SELECT *
                 FROM bo.sludge_checktray_observations
                 WHERE id = $1`,
                [Number(id)]
            );

            if (existing.rowCount === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Observation not found'
                });
            }

            const oldRecord = existing.rows[0];

            const farmId = req.body.farmId ?? oldRecord.farm_id;
            const pondId = req.body.pondId ?? oldRecord.pond_id;
            const sludgeColorId =
                req.body.sludgeColorId ?? oldRecord.sludge_color_id;
            const comment = req.body.comment ?? oldRecord.comment;
            const observedAt =
                req.body.observedAt ?? oldRecord.observed_at;

            if (
                !String(farmId).trim() ||
                !String(pondId).trim() ||
                !String(comment).trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Farm, pond and comment cannot be empty'
                });
            }

            if (!/^\d+$/.test(String(sludgeColorId))) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid sludgeColorId'
                });
            }

            if (
                req.body.observedAt &&
                Number.isNaN(Date.parse(req.body.observedAt))
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid observedAt date'
                });
            }

            const color = await pool.query(
                `SELECT id
                 FROM bo.sludge_color
                 WHERE id = $1 AND is_active = TRUE`,
                [Number(sludgeColorId)]
            );

            if (color.rowCount === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid or inactive sludge color'
                });
            }

            const imageUrl = req.file
                ? `/uploads/sludge-checktray/${req.file.filename}`
                : oldRecord.image_url;

            const result = await pool.query(
                `
                UPDATE bo.sludge_checktray_observations
                SET
                    farm_id = $1,
                    pond_id = $2,
                    sludge_color_id = $3,
                    image_url = $4,
                    comment = $5,
                    observed_at = $6,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $7
                RETURNING *
                `,
                [
                    String(farmId),
                    String(pondId),
                    Number(sludgeColorId),
                    imageUrl,
                    String(comment).trim(),
                    observedAt,
                    Number(id)
                ]
            );

            newImagePath = null;

            if (req.file) {
                removeLocalImage(oldRecord.image_url);
            }

            return res.json({
                success: true,
                message: 'Sludge observation updated successfully',
                data: result.rows[0]
            });

        } catch (error) {
            if (newImagePath && fs.existsSync(newImagePath)) {
                fs.unlinkSync(newImagePath);
            }

            return sendError(res, error);
        }
    }
);

// ============================================
// 7. DELETE SLUDGE OBSERVATION
// DELETE /observations/:id
// ============================================

sludgeChecktrayRouter.delete(
    '/observations/:id',
    async (req, res) => {
        try {
            const id = req.params.id;

            if (!/^\d+$/.test(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid observation ID'
                });
            }

            const result = await pool.query(
                `
                DELETE FROM bo.sludge_checktray_observations
                WHERE id = $1
                RETURNING *
                `,
                [Number(id)]
            );

            if (result.rowCount === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Observation not found'
                });
            }

            removeLocalImage(result.rows[0].image_url);

            return res.json({
                success: true,
                message: 'Sludge observation deleted successfully',
                data: {
                    id: Number(id)
                }
            });

        } catch (error) {
            return sendError(res, error);
        }
    }
);

// ============================================
// 8. MULTER ERROR HANDLER
// ============================================

sludgeChecktrayRouter.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: error.code === 'LIMIT_FILE_SIZE'
                ? 'Image size must not exceed 10 MB'
                : error.message
        });
    }

    if (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }
});

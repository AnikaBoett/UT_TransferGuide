import express from "express";
import multer from "multer";
import OpenAI from "openai";
import cors from "cors";
import { createRequire } from "module";

import dotenv from "dotenv";
dotenv.config();

const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

const app = express();
app.use(cors());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB prototype limit
  },
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function buildDataUrl(mimetype, buffer) {
  const base64 = buffer.toString("base64");
  return `data:${mimetype};base64,${base64}`;
}

async function extractCoursesFromText(transcriptText) {
  const response = await openai.responses.create({
    model: "gpt-4o",
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: `
You are extracting course codes from a mock student transcript.

Return only JSON that matches the schema.

Rules:
- Ignore grades
- Ignore semester headings
- Ignore duplicate courses
- Normalize prefix to uppercase
- Only include actual course codes
- If none are found, return {"courses":[]}

Transcript text:
${transcriptText}
`,
          },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "transcript_courses",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            courses: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  prefix: { type: "string" },
                  number: { type: "string" },
                },
                required: ["prefix", "number"],
              },
            },
          },
          required: ["courses"],
        },
      },
    },
  });

  return JSON.parse(response.output_text);
}

async function extractCoursesFromImage(mimetype, buffer) {
  const imageDataUrl = buildDataUrl(mimetype, buffer);

  const response = await openai.responses.create({
    model: "gpt-4o",
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_image",
            image_url: imageDataUrl,
            detail: "high",
          },
          {
            type: "input_text",
            text: `
Extract all course codes visible in this mock transcript image.

Return only JSON that matches the schema.

Rules:
- Ignore grades
- Ignore duplicate courses
- Normalize prefix to uppercase
- Only include actual course codes
- If none are found, return {"courses":[]}
`,
          },
        ],
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "transcript_courses",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            courses: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                properties: {
                  prefix: { type: "string" },
                  number: { type: "string" },
                },
                required: ["prefix", "number"],
              },
            },
          },
          required: ["courses"],
        },
      },
    },
  });

  return JSON.parse(response.output_text);
}

app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }

    const { mimetype, buffer, originalname, size } = req.file;
    console.log("Uploaded:", originalname, mimetype, size);

    let parsed;

    if (mimetype === "application/pdf") {
      const pdfResult = await pdf(buffer);
      const transcriptText = pdfResult.text?.trim() || "";

      if (!transcriptText) {
        return res.status(400).json({
          error: "Could not extract text from PDF.",
        });
      }

      parsed = await extractCoursesFromText(transcriptText);
    } else if (mimetype.startsWith("image/")) {
      parsed = await extractCoursesFromImage(mimetype, buffer);
    } else {
      return res.status(400).json({
        error: "Unsupported file type. Please upload a PDF or image.",
      });
    }

    return res.json(parsed);
  } catch (err) {
    console.error("Upload failed:", err);
    return res.status(500).json({
      error: "Upload failed.",
      details: err.message,
    });
  }
});

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
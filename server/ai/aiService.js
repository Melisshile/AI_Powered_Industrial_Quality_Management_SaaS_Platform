const { GoogleGenerativeAI } = require('@google/generative-ai')

let model

function getModel() {
  if (model) return model
  const key = process.env.GEMINI_API_KEY
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured on the server')
  }
  const genAI = new GoogleGenerativeAI(key)
  model = genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
  })
  return model
}

/**
 * Converts a spoken inspection phrase into structured JSON (Google Generative AI).
 */
async function parseVoiceMeasurement(transcript) {
  const m = getModel()
  const prompt = `You are an industrial quality assistant. Extract a measurement from the user's speech.
Return ONLY valid JSON with keys: measurementPoint (string like "PT1"), sample (string like "Sample1"), value (number).
Normalize sample to title case with "Sample" prefix if a number was spoken (e.g. sample one -> Sample1).
If a value cannot be determined, set value to null.

Examples:
"PT1 sample1 equals 12.5" -> {"measurementPoint":"PT1","sample":"Sample1","value":12.5}
"Point 1 sample 1 is 13" -> {"measurementPoint":"PT1","sample":"Sample1","value":13}
"Record 13 for PT1" -> {"measurementPoint":"PT1","sample":null,"value":13}

User said:
"""${transcript}"""`

  const result = await m.generateContent(prompt)
  const text = result.response.text().trim()
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) {
    throw new Error('AI model did not return JSON')
  }
  return JSON.parse(jsonMatch[0])
}

module.exports = { parseVoiceMeasurement }

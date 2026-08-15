// src/components/admin/ai/callGeminiAdmin.js
// Makes the client-side fetch call to Gemini for the Admin AI Assistant

export const callGeminiAdmin = async (userMessage, context, conversationHistory = []) => {
  const systemInstruction = {
    role: 'system',
    parts: [{ text: `You are an AI Operational Assistant in CrisisBridge, a premium hotel emergency coordination dashboard.
Analyze and assist the admin with the real-time operational context provided below.
Give concise, data-driven, professional updates and recommendations. Keep responses under 90 words.
Never hallucinate statistics not present in the context.

LATEST HOTEL OPERATIONAL CONTEXT:
${context}` }]
  }

  try {
    const contents = []
    
    // Convert conversation history to Gemini format
    conversationHistory.forEach(m => {
      const role = m.sender === 'user' ? 'user' : 'model'
      contents.push({
        role,
        parts: [{ text: m.text }]
      })
    })

    // Add current user message
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }]
    })

    // Clean up alternating role sequence if needed
    const cleanedContents = []
    contents.forEach(item => {
      if (cleanedContents.length === 0) {
        if (item.role === 'user') cleanedContents.push(item)
      } else if (cleanedContents[cleanedContents.length - 1].role !== item.role) {
        cleanedContents.push(item)
      }
    })

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: systemInstruction,
          contents: cleanedContents,
          generationConfig: { temperature: 0.5, maxOutputTokens: 300 }
        })
      }
    )

    const data = await res.json()
    if (data.error) throw new Error(data.error.message)
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No operational summary available at this time.'
  } catch (err) {
    console.error('Admin AI Assistant Error:', err)
    throw new Error('NETWORK_ERROR')
  }
}

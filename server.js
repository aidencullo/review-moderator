const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.post('/api/moderate', async (req, res) => {
  const { apiKey, landlordName, reviewText, rating } = req.body;

  if (!apiKey) return res.status(400).json({ error: 'API key is required' });
  if (!landlordName || !reviewText || !rating) {
    return res.status(400).json({ error: 'landlordName, reviewText, and rating are required' });
  }

  const client = new Anthropic({ apiKey });

  const prompt = `You will be acting as a content moderator and analyzer for a landlord rating application. Users submit reviews about their landlords, and your job is to validate, categorize, and process these reviews before they are displayed on the platform.

Here is the landlord being reviewed:
<landlord_name>
${landlordName}
</landlord_name>

Here is the review text submitted by the user:
<review_text>
${reviewText}
</review_text>

Here is the rating given (on a scale of 1-5, where 1 is worst and 5 is best):
<rating>
${rating}
</rating>

Your task is to analyze this review and determine whether it should be approved for the platform. Follow these guidelines:

**Content Moderation Rules:**
- Reject reviews that contain profanity, hate speech, threats, or harassment
- Reject reviews that contain personal information like phone numbers, addresses, or email addresses (property addresses are acceptable)
- Reject reviews that are spam, advertisements, or completely off-topic
- Reject reviews that are too short to be useful (less than 10 words)
- Reject reviews that don't actually discuss the landlord or rental experience

**Validation Rules:**
- The review should be substantive and provide specific information about the rental experience
- The rating should be consistent with the review content (e.g., a 1-star rating shouldn't have an entirely positive review)
- The review should mention relevant aspects of the landlord-tenant relationship

**If the review is approved**, categorize it by identifying which of the following themes are present (there may be multiple):
- Maintenance and repairs
- Communication and responsiveness
- Deposit return and fees
- Property condition
- Lease terms and flexibility
- Respect for tenant rights
- Value for money

Provide your response in the following format:

<decision>
Write either "APPROVED" or "REJECTED"
</decision>

<reasoning>
Explain your decision. If rejected, specify which rule was violated. If approved, explain why the review meets the guidelines and list the themes you identified.
</reasoning>

<themes>
If approved, list the relevant themes as a comma-separated list. If rejected, write "N/A"
</themes>

<consistency_check>
If approved, briefly note whether the rating and review text are consistent with each other. If rejected, write "N/A"
</consistency_check>`;

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = message.content[0].text;

    const extract = (tag) => {
      const match = text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
      return match ? match[1].trim() : '';
    };

    res.json({
      decision: extract('decision'),
      reasoning: extract('reasoning'),
      themes: extract('themes'),
      consistencyCheck: extract('consistency_check'),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Moderation request failed' });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Review moderator running on http://localhost:${PORT}`));

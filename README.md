# CRO Recommendation Agent

A LangGraph-based agent that analyzes competitor websites and generates actionable A/B test recommendations for conversion rate optimization.

## Quick Start

```bash
# Clone the repository (if from remote)
git clone <repository-url>
cd cro-recommendation-agent

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your API keys

# Run the agent
npm run dev <targetUrl> <competitor1> <competitor2> <competitor3>
```

## Features

- Analyzes target website and 3 competitor websites
- Extracts key CRO elements (hero sections, CTAs, forms, social proof, navigation, pricing)
- Generates 3 specific, actionable A/B test recommendations
- Outputs structured JSON and readable Markdown summaries
- Each recommendation includes:
  - Clear Control vs Variant definitions
  - Competitor evidence and CRO rationale
  - Testable hypothesis
  - Specific implementation details (pages and placement)

## Prerequisites

- Node.js 18+ 
- OpenAI API key
- Tavily API key (get one at https://tavily.com)

## Installation

```bash
npm install
```

## Configuration

### Option 1: Using .env File (Recommended)

1. Create a `.env` file in the project root:
   ```bash
   # Copy the example file
   cp .env.example .env
   ```

2. Edit `.env` and add your API keys:
   ```
   OPENAI_API_KEY=your-openai-api-key-here
   OPENAI_MODEL=gpt-4o-mini  # Options: gpt-4o (best), gpt-4o-mini (default), gpt-4-turbo
   TAVILY_API_KEY=your-tavily-api-key-here
   ```

   **Model Options:**
   - `gpt-4o` - Best quality, most expensive (~$2.50/1M tokens)
   - `gpt-4o-mini` - Good quality, fast, cheap (~$0.15/1M tokens) - **Recommended**
   - `gpt-4-turbo` - Good quality, balanced price

3. The `.env` file is automatically loaded when you run the agent.

**Note:** The `.env` file is already in `.gitignore`, so your keys won't be committed to git.

### Option 2: Environment Variables

Set your API keys as environment variables:

#### Windows PowerShell

Open PowerShell and run:

```powershell
$env:OPENAI_API_KEY="your-openai-api-key-here"
$env:TAVILY_API_KEY="your-tavily-api-key-here"
```

**Note:** These environment variables only last for the current PowerShell session. To make them permanent, you can:

1. **Set for current session only** (temporary):
   ```powershell
   $env:OPENAI_API_KEY="your-openai-api-key-here"
   $env:TAVILY_API_KEY="your-tavily-api-key-here"
   ```

2. **Set permanently** (for all future sessions):
   ```powershell
   [System.Environment]::SetEnvironmentVariable('OPENAI_API_KEY', 'your-openai-api-key-here', 'User')
   [System.Environment]::SetEnvironmentVariable('TAVILY_API_KEY', 'your-tavily-api-key-here', 'User')
   ```
   Then restart your terminal/PowerShell.

### Windows CMD

```cmd
set OPENAI_API_KEY=your-openai-api-key-here
set TAVILY_API_KEY=your-tavily-api-key-here
```

### Linux/Mac

```bash
export OPENAI_API_KEY=your-openai-api-key-here
export TAVILY_API_KEY=your-tavily-api-key-here
```

### Verify Your Keys Are Set

In PowerShell, you can verify with:
```powershell
echo $env:OPENAI_API_KEY
echo $env:TAVILY_API_KEY
```

## Usage

```bash
npm run dev <targetUrl> <competitor1> <competitor2> <competitor3>
```

### Example

```bash
npm run dev https://example.com https://competitor1.com https://competitor2.com https://competitor3.com
```

## Output

The agent generates two output files in the `output/` directory:

1. **JSON file** (`recommendations-<timestamp>.json`) - Structured data for programmatic use
2. **Markdown file** (`recommendations-<timestamp>.md`) - Human-readable summary

Both files contain the same 3 A/B test recommendations with all required details.

## Recommendation Quality Standards

Each recommendation meets these criteria:

- **Business Impact**: Meaningfully different, non-generic tests that can plausibly improve real outcomes (purchases, sign-ups, AOV)
- **Actionability**: Precise Control vs Variant definitions, placement, and scope that a product/design/engineering team can implement without clarification
- **Evidence-Based**: Cites specific competitor patterns and CRO rationale

## Project Structure

```
src/
  ├── index.ts           # Main entry point
  ├── agent.ts           # LangGraph agent workflow
  ├── websiteAnalyzer.ts # Website scraping and analysis
  ├── output.ts          # Output formatting
  └── types.ts           # TypeScript type definitions
```

## Development

```bash
# Build TypeScript
npm run build

# Run compiled code
npm start

# Run with TypeScript directly (development)
npm run dev
```

## Dependencies

- `@langchain/langgraph` - LangGraph for agent orchestration
- `@langchain/openai` - OpenAI integration
- `cheerio` - HTML parsing and analysis
- `zod` - Schema validation

## Notes

- The agent uses GPT-4o for recommendation generation
- Website analysis uses Tavily's Extract API for robust content extraction, including JavaScript-rendered content
- Tavily handles anti-scraping measures and provides better extraction than traditional scraping methods
- The agent uses Tavily's advanced extraction mode for comprehensive content analysis

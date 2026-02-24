import OpenAI from 'openai';
import readlineSync from 'readline-sync';

const client = new OpenAI({
    baseURL: 'http://127.0.0.1:11434/v1',
    apiKey: '266bc47f83fa4e4293cbf4c3b6047b2a.DD-S2O0DCy3P_HpNkQs0nJWp'
});

function getWeatherDetails(city = '') {
    const cityName = city.toLowerCase().trim();
    if (cityName === "banglore" || cityName === "bangalore") return 20;
    if (cityName === "mumbai") return 30;
    if (cityName === "delhi") return 40;
    if (cityName === "hyderabad") return 15;
    if (cityName === "mohali") return 12;
    return null;
}

const tools = {
    "getWeatherDetails": getWeatherDetails
};

const SYSTEM_PROMPT = `
You are an AI Assistant that strictly answers queries using JSON.

Available external tool:
- getWeatherDetails(city: string): Returns the temperature in Celsius as a number for a given city in India. 

# Strict Steps

Step 1 (Plan & Action): You must run a plan to decide what tool to run.
{ "type": "action", "function": "getWeatherDetails", "input": "<city_name_lowercase>" }

Step 2 (Output): Provide the final output from your observation.
{ "type": "output", "output": "The temperature is <temp>°C" }
`;

async function agent(userMessage) {
    let messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `{"type": "user", "user": "${userMessage}"}` }
    ];

    while (true) {
        let responseContent;
        try {
            console.log("⏳ Waiting for AI...");
            const chatResponse = await client.chat.completions.create({
                model: 'qwen2.5:0.5b',
                messages: messages,
                response_format: { type: "json_object" }
            });

            responseContent = chatResponse.choices[0].message.content.trim();
            console.log("✅ AI Responded:", responseContent);
        } catch (error) {
            console.error("AI Error:", error.message);
            return;
        }

        messages.push({ role: 'assistant', content: responseContent });

        let parsedState;
        try {
            parsedState = JSON.parse(responseContent);
        } catch (error) {
            console.log("\n⚠️ Model hallucinated JSON error. We will abort.");
            break;
        }

        if (parsedState.type === 'action') {
            const fn = tools[parsedState.function];
            if (!fn) {
                console.log(`🤖 Unknown tool requested: ${parsedState.function}`);
                return;
            }

            console.log(`\n🔨 Taking Action: ${parsedState.function}("${parsedState.input}")`);
            const tempC = fn(parsedState.input);

            if (tempC !== null) {
                const tempF = (tempC * 9 / 5) + 32;
                const tempK = tempC + 273.15;

                console.log(`👀 Observation fetched from tool: ${tempC}°C`);
                console.log(`\n✅ Final Agent Answer:\nCity: ${parsedState.input.charAt(0).toUpperCase() + parsedState.input.slice(1)}\nWeather: ${tempC}°C | ${tempF}°F | ${tempK}K\n`);
                break; // Because local LLMs struggle with looping reasoning, we'll terminate successfully here.
            } else {
                console.log(`👀 Observation: City not found in system.`);
                messages.push({ role: 'user', content: `{"type": "observation", "observation": "City not found"}` });
            }
        }
        else if (parsedState.type === 'output') {
            console.log(`✅ Final Agent output: ${parsedState.output}`);
            break;
        }
        else {
            break;
        }
    }
}

const userQuery = readlineSync.question('Enter your question: ');
if (userQuery) {
    await agent(userQuery);
}
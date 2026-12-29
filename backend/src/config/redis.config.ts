import { createClient } from "redis";

const redisHost = process.env.REDIS_HOST?.trim();
const redisPort = process.env.REDIS_PORT?.trim();
const redisUrl =
	redisHost && redisPort
		? `redis://${redisHost}:${redisPort}`
		: "redis://127.0.0.1:6379";

const redisClient = createClient({
	url: redisUrl,
});

redisClient.on("error", (error) => {
	console.error("Redis error:", error);
});

const connectRedis = async () => {
	if (!redisHost || !redisPort) {
		console.warn(
			"REDIS_HOST or REDIS_PORT is not configured; skipping Redis connection attempt",
		);
		return;
	}
	if (redisClient.isOpen) {
		return;
	}
	try {
		await redisClient.connect();
		console.log("Connected to Redis");
	} catch (error) {
		console.error("Error connecting to Redis:", error);
	}
};

export { redisClient, connectRedis };

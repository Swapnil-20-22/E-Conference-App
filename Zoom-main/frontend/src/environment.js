const IS_PROD = true;

const server = IS_PROD
    ? "https://e-conference-app.onrender.com"
    : "http://localhost:8000";

export default server;

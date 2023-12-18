import getToken from "./getToken";
import { ISpikeGetTokenOptions, ISpikeJWTValidations } from "./interface";
import validateSpikeToken from "./validateSpikeToken";
import PublicKeyManager from "./publicKeyManager";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const getTokenOptions: ISpikeGetTokenOptions = {
    ClientId: "EPBpjCiczupCXZgBEq3ARZCinUt4LSXtOsVrI1Ub",
    ClientSecret:
        "gdpGpWrqFht~29iGBFhdoWwNPoyWtXiGgbm8bi6RwbYECJVGww33Ajks5EXEOzVHPiVezx2LhAe6vxzwUzSP2fV8~GpZoDPlHHpv",
    spikeURL: "https://ospike.northeurope.cloudapp.azure.com",
    spikeGetTokenRoute: "/oauth2/token",
    tokenGrantType: "client_credentials",
    tokenAudience: "kartoffel",
    hostHeader: false,
};
const PKManager = new PublicKeyManager({
    path: "./certificate/publicKey.pem",
    url: getTokenOptions.spikeURL,
    downloadRoute: "/.well-known/publickey.pem",
    renewalIntervalMs: 0,
});

const main = async () => {
    const token = await getToken(getTokenOptions);
    if (!token) throw new Error("Failed to get spike token");

    const body = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString("utf8"));
    body.exp = new Date(body.exp * 1000);
    body.iat = new Date(body.iat * 1000);
    console.log(body);

    const publicKey = await PKManager.getPublicKey();

    try {
        const extendedValidationOptions: ISpikeJWTValidations = {
            // Main options
            audience: getTokenOptions.tokenAudience, // in our case 'kartoffel'
            scopes: ["read"], // read is the only scope we have
            clientId: getTokenOptions.ClientId, // in our case 'EPBpjCiczupCXZgBEq3ARZCinUt4LSXtOsVrI1Ub' (Drive)
            clientName: "Drive",

            // Secondary options
            algorithms: ["RS256"], // this is the only algorithm supported by spike (is ok if you don't provide it)
            issuer: getTokenOptions.spikeURL, // the issuer is always spike
            subject: getTokenOptions.ClientId, //spike returns the clientId in the sub field
            clockTolerance: 60, //tolerate delay of 60 seconds
            maxAge: "3m", // spike default max age (outside) is three minutes
        };

        validateSpikeToken(token, publicKey, extendedValidationOptions);
        console.log("Token is valid (extended validations)");
    } catch (error) {
        console.log(`Token is invalid (extended validations): ${error}`);
    }

    try {
        const minimalValidationOptions: ISpikeJWTValidations = {
            audience: getTokenOptions.tokenAudience,
            scopes: ["read"],
        };

        validateSpikeToken(token, publicKey, minimalValidationOptions);
        console.log("Token is valid (minimal validations)");
    } catch (error) {
        console.log(`Token is invalid (minimal validations): ${error}`);
    }
};

main().catch((error) => {
    console.error(error);
    process.exit(1);
});

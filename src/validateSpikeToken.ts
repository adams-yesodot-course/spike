import * as jwt from "jsonwebtoken";
import { ISpikeJWTValidations } from "./interface";

const isSubsetArray = (a: any[], b: any[]) => {
    return a.every((val) => b.includes(val));
};

const validateSpikeToken = (token: string, publicKey: string, validations: ISpikeJWTValidations) => {
    const { scopes, clientId, clientName, ...jwtVerifyOptions } = validations;

    const payload = jwt.verify(token, publicKey, {
        clockTimestamp: Date.now() / 1000,
        ...jwtVerifyOptions,
    });

    if (typeof payload !== "object") {
        throw new Error("Invalid JWT payload");
    }

    if (clientId && payload.clientId !== clientId) throw new Error("Invalid JWT clientId");

    if (clientName && payload.clientName !== clientName) throw new Error("Invalid JWT clientName");

    if (scopes && !(Array.isArray(payload.scope) && isSubsetArray(scopes, payload.scope)))
        throw new Error("Invalid JWT scope");
};

export default validateSpikeToken;

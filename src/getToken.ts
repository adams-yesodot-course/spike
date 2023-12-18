import axios from "axios";
import { ISpikeGetTokenOptions } from "./interface";

// This is a very primitive implementation of a token getter. SHOULD NOT be used in production.
const getToken = async (options: ISpikeGetTokenOptions) => {
    const body = {
        grant_type: options.tokenGrantType,
        audience: options.tokenAudience,
    };
    const spikeHeaders = {
        headers: {
            Authorization: `Basic ${Buffer.from(`${options.ClientId}:${options.ClientSecret}`).toString("base64")}`,
            "Content-Type": "application/json",
            ...(options.hostHeader ? { Host: options.spikeURL.split("/")[2] } : {}),
        },
    };

    const { status, data } = await axios.post(options.spikeURL + options.spikeGetTokenRoute, body, spikeHeaders);

    if (status === 200 && data?.access_token) {
        return data.access_token;
    }

    throw new Error("Failed to get spike token");
};

export default getToken;

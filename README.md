<h1 id="spike">Spike :nerd_face:</h1>

<img src="assets/oauth.png" align="left" alt="Oauth logo" height="100"/>

In this workshop we will be covering **Spike** which is an auth service we use for client authentication.

**Spike** is an **Oauth2** service that allows us to receive and provide authenticated services. It has a Web UI for creating and managing clients [here](https://spike.northeurope.cloudapp.azure.com), and its docs are located [here](https://spike-docs.northeurope.cloudapp.azure.com) (even though they are not that great).

The goal of this readme is to serve as a refresher for you when you need to work with **Spike** or just forgot some of the details.

<h2 id="table-of-contents">:scroll: Table of Contents</h2>

- [Spike :nerd_face:](#spike)
  - [:scroll: Table of Contents](#table-of-contents)
  - [:books: Workshop Contents](#contents)
  - [:page_with_curl: The gist of things](#the-gist-of-things)
    - [When a service provider wants to use Spike for authentication it does the following:](#service-provider)
    - [When a client wants to use Spike for authentication it does the following:](#client)
  - [:memo: Cheat Sheet](#cheat-sheet)
    - [:wrench: Spike JWT interface](#spike-jwt)
    - [:wrench: Get Spike Token](#get-spike-token)
    - [:wrench: Validate Spike JWT](#validate-spike-jwt)

<h2 id="contents">:books: Workshop Contents</h2>

- Spike UI
- Clients and Scopes
- How spike works
- How to use spike

<h2 id="the-gist-of-things">:page_with_curl: The gist of things</h2>

Authentication using **Spike** goes like this:

```text
╭────────────────────╮
│        Spike       │ ② Spike checks the provided credentials and return a jwt access token to the Client
╰────────────────────╯
          ②⇳
╭────────────────────╮
│                    │ ② Client periodically requests a new access token from Spike (until expiration) (Client -> Spike)
│       Client       │ ③ Client sends a request to the service provider with the access token (Client -> Service Provider)
│                    │
╰────────────────────╯
       ③⇩   ④⇧
╭────────────────────╮
│                    │ ① Service provider periodically gets the public key from Spike (Service Provider -> Spike). 
│  Service Provider  │ ④ Service Provider validates the token and responds with the requested data.
│                    │
╰────────────────────╯
          ①⇳
╭────────────────────╮
│        Spike       │
╰────────────────────╯
```

<h3 id="service-provider">When a service provider wants to use Spike for authentication it does the following:</h3>

➤ Creates a **Client** in the **Spike UI**.

➤ Gives scopes to the **Clients** that want to use it.

➤ Periodically requests the public key from **Spike** (To keep it up to date).

➤ On each authenticated request it validates the **access token** provided by the client. Validations mainly include checking the validity of the token (Signature, expiration, etc.), checking the scopes and checking the audience.

➤ If all validations pass it responds with the requested data.

<h3 id="client">When a client wants to use Spike for authentication it does the following:</h3>

➤ Creates a **Client** in the **Spike UI**.

➤ Requests the **Service Provider** to give it access to its service (appropriate scopes).

➤ The **Client** sends a request to **Spike** with the `client_id`, `client_secret` and `audience` (The service provider it wants to use).

➤ **Spike** checks the provided credentials and returns a **JWT access token** to the **Client**.

➤ Tokens have expiration time so the **Client** will periodically request a new token from **Spike**.

➤ The **Client** sends a request to the **Service Provider** with the **access token** in the `Authorization` header.

➤ The **Service Provider** validates the token and responds with the requested data.

<h2 id="cheat-sheet">:memo: Cheat Sheet</h2>

<h3 id="spike-jwt">:wrench: Spike JWT interface</h3>

This is how a spike jwt looks like:

```typescript
interface SpikeJWT {
  aud: string; // The service provider
  sub: string; // The Client ID
  scope: string[]; // The scopes the client has to the service provider
  clientId: string; // The Client ID
  clientName: string; // The Client Name
  iat: number; // The time the token was issued in seconds since the epoch
  exp: number; // The time the token will expire in seconds since the epoch
  iss: string; // The issuer
}
```

<h3 id="get-spike-token">:wrench: Get Spike Token</h3>

Below is a very basic example of how to get a spike token. **You should not use this in production**, instead you should memoize the token and request a new one only when it expires. Moreover, handling race conditions is also important when using multiple instances of the same service.

```typescript
const body = {
    grant_type: "client_credentials", // It's always client_credentials
    audience: "SomeService", // The Service you want to access
};

const ClientId = "clientId"; // The client id you got from spike
const ClientSecret = "clientSecret"; // The client secret you got from spike

const options = {
    headers: {
        Authorization: `Basic ${Buffer.from(`${ClientId}:${ClientSecret}`).toString("base64")}`,
        "Content-Type": "application/json",
    },
};

const spikeGetTokenUrl = "https://ospike.northeurope.cloudapp.azure.com/oauth2/token";

const { status, data } = await axios.post(spikeGetTokenUrl, body, options);

if (status !== 200 || data?.access_token) {
    throw new Error("Failed to get spike token");
}
```

<h3 id="validate-spike-jwt">:wrench: Validate Spike JWT</h3>

Below is a function that validates a spike jwt. It will typically be used by the service provider as a middleware. First extracting the token from the `Authorization` header and then validating it.

```typescript
interface ISpikeJWTValidations {
    // Main options
    audience: string | RegExp; // Validate that the audience is the service provider
    scopes: Array<string>; // The scopes the client should have to the service provider
    clientId?: string; // Optionally validate the request client id
    clientName?: string; // Optionally validate the request client name

    // Secondary options
    algorithms?: jwt.Algorithm[]; // The allowed algorithms, Spike uses RS256
    issuer?: string; // Optionally validate the issuer. It's always "https://ospike.northeurope.cloudapp.azure.com"
    subject?: string; // Optionally validate the subject
    clockTolerance?: number; // How much time in seconds to allow for clock skew
    maxAge?: number | string; // The maximum allowed age for tokens to still be valid
}

const isSubsetArray = (a: any[], b: any[]) => {
    return a.every((val) => b.includes(val));
};

const validateSpikeToken = (token: string, publicKey: string, validations: ISpikeJWTValidations) => {
    const { clientId, clientName, scopes, ...jwtVerifyOptions } = validations;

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
        throw new Error("Invalid JWT scopes");
};
```

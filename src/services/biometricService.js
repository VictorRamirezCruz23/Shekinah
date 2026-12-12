/* ========================================================
   BIOMETRIC & LFT CONSENT SERVICE — SHEKINAH Logistics
   Cumplimiento: Ley Federal del Trabajo (Arts. 58-69, 132, 134, 784, 804)
   y LFPDPPP (Protección de Datos Personales en Posesión de Particulares).
   - Usa WebAuthn (Passkeys / Huella / FaceID / Windows Hello) local del dispositivo.
   - NUNCA almacena huellas ni rasgos biométricos crudos en servidor/Firestore.
   ======================================================== */

const CREDENTIAL_KEY_PREFIX = 'shekinah_webauthn_cred_';
const CONSENT_KEY_PREFIX = 'shekinah_lft_consent_';

function toBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(base64Url) {
    const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const base64 = (base64Url + pad).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export const BiometricService = {
    /**
     * Verifica si el navegador y dispositivo soportan autenticador biométrico de plataforma
     */
    async isPlatformBiometricAvailable() {
        try {
            if (!window.PublicKeyCredential || !navigator.credentials) return false;
            if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
                return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
            }
            return false;
        } catch {
            return false;
        }
    },

    hasLftConsent(userId) {
        if (!userId) return false;
        try {
            const raw = localStorage.getItem(`${CONSENT_KEY_PREFIX}${userId}`);
            return Boolean(raw && JSON.parse(raw).accepted);
        } catch {
            return false;
        }
    },

    saveLftConsent(userId) {
        if (!userId) return;
        localStorage.setItem(
            `${CONSENT_KEY_PREFIX}${userId}`,
            JSON.stringify({
                accepted: true,
                acceptedAt: new Date().toISOString(),
                legalBasis: 'LFT Arts. 58-69, 132, 134, 784, 804 y LFPDPPP',
            })
        );
    },

    hasRegisteredBiometric(userId) {
        if (!userId) return false;
        return Boolean(localStorage.getItem(`${CREDENTIAL_KEY_PREFIX}${userId}`));
    },

    /**
     * Enrola la credencial biométrica del dispositivo (Huella / FaceID / Windows Hello)
     */
    async registerDeviceBiometric(user) {
        const available = await this.isPlatformBiometricAvailable();
        if (!available) {
            throw new Error('Este dispositivo no cuenta con autenticador biométrico compatible (Huella / FaceID / Windows Hello).');
        }

        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);
        const userIdBytes = new TextEncoder().encode(user.id || user.email || 'shekinah-user');

        const credential = await navigator.credentials.create({
            publicKey: {
                challenge,
                rp: {
                    name: 'SHEKINAH Logistics',
                    id: window.location.hostname,
                },
                user: {
                    id: userIdBytes,
                    name: user.email || user.id,
                    displayName: user.fullName || user.firstName || 'Colaborador SHEKINAH',
                },
                pubKeyCredParams: [
                    { type: 'public-key', alg: -7 },   // ES256
                    { type: 'public-key', alg: -257 }, // RS256
                ],
                authenticatorSelection: {
                    authenticatorAttachment: 'platform',
                    userVerification: 'required',
                },
                timeout: 45000,
                attestation: 'none',
            },
        });

        if (!credential || !credential.rawId) {
            throw new Error('No se pudo completar el registro biométrico.');
        }

        const credId = toBase64Url(credential.rawId);
        localStorage.setItem(`${CREDENTIAL_KEY_PREFIX}${user.id}`, credId);

        return {
            credentialId: credId,
            registeredAt: new Date().toISOString(),
        };
    },

    /**
     * Verifica identidad biométrica al tomar o terminar asistencia.
     * Si el usuario aún no enroló biometría pero su dispositivo la soporta, la enrola primero.
     * Si el dispositivo no soporta biometría de plataforma, retorna verificación alterna documentada.
     */
    async verifyIdentity(user) {
        const available = await this.isPlatformBiometricAvailable();
        const timestamp = new Date().toISOString();

        if (!available) {
            return {
                verified: true,
                method: 'device-confirmed',
                label: 'Confirmación de dispositivo (sin sensor biométrico)',
                timestamp,
            };
        }

        let storedCredId = localStorage.getItem(`${CREDENTIAL_KEY_PREFIX}${user.id}`);
        if (!storedCredId) {
            const reg = await this.registerDeviceBiometric(user);
            return {
                verified: true,
                method: 'webauthn-platform',
                label: 'Biometría del dispositivo (Huella / FaceID)',
                credentialId: reg.credentialId,
                timestamp,
            };
        }

        const challenge = new Uint8Array(32);
        crypto.getRandomValues(challenge);

        const assertion = await navigator.credentials.get({
            publicKey: {
                challenge,
                rpId: window.location.hostname,
                allowCredentials: [
                    {
                        type: 'public-key',
                        id: fromBase64Url(storedCredId),
                    },
                ],
                userVerification: 'required',
                timeout: 45000,
            },
        });

        if (!assertion) {
            throw new Error('Verificación biométrica cancelada o fallida.');
        }

        return {
            verified: true,
            method: 'webauthn-platform',
            label: 'Biometría del dispositivo (Huella / FaceID)',
            credentialId: storedCredId,
            timestamp,
        };
    },
};

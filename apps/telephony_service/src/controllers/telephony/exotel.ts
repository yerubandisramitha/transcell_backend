import axios from 'axios';
import FormData from 'form-data';
import { GlobalEnv } from '../../config/env';


// Provider adapter (migrated from ./exotel/exotel.ts)
export const ExotelProvider = {
	formatOutgoingAudio(session: any, audioData: Buffer) {
		if (!session.streamSid) {
			return null;
		}

		const timestamp = Date.now().toString();
		return {
			event: 'media',
			stream_sid: session.streamSid,
			media: {
				payload: audioData.toString('base64'),
				chunk: timestamp,
				timestamp: timestamp,
			},
		};
	},

	async handleIncomingMessage(session: any, data: any, logger?: any) {
		const eventType = data.event;

		switch (eventType) {
			case 'connected':
				// No-op for now
				break;

			case 'start': {
				const startData = data.start || {};
				session.streamSid = startData.stream_sid || data.stream_sid || 'N/A';
				session.callSid = startData.call_sid || 'N/A';
				const fromNumber = startData.from || 'N/A';
				const toNumber = startData.to || 'N/A';
				const mediaFormat = startData.media_format || {};
				logger && logger.info(`Exotel START - streamSid=${session.streamSid}, from=${fromNumber}, to=${toNumber}, media=${JSON.stringify(mediaFormat)}`);
				
				// Update participant attributes with phone numbers from WebSocket start event
				if (fromNumber !== 'N/A' || toNumber !== 'N/A') {
					const phoneAttributes:any = {};
					if (fromNumber !== 'N/A') phoneAttributes['sip.metadata.from'] = String(fromNumber);
					if (toNumber !== 'N/A') phoneAttributes['sip.metadata.to'] = String(toNumber);
					
					// Update participant attributes in LiveKit
					session.updateParticipantAttributes(phoneAttributes).then((success:any) => {
						if (success) {
							logger && logger.info(`Updated participant with phone numbers: from=${fromNumber}, to=${toNumber}`);
						} else {
							logger && logger.warn(`Failed to update participant with phone numbers`);
						}
					}).catch((err:any) => {
						logger && logger.warn(`Error updating participant attributes: ${err.message}`);
					});
				}
				break;
			}

			case 'media': {
				const mediaData = data.media || {};
				const payload = mediaData.payload || '';
				if (payload && payload.length > 0) {
					const audioData = Buffer.from(payload, 'base64');
					session.addAudioFrame(audioData);
				}
				break;
			}

			case 'clear': {
				const clearStreamSid = data.stream_sid || session.streamSid;
				const clearResponse = {
					event: 'clear',
					stream_sid: clearStreamSid,
				};
				try {
					session.websocket && session.websocket.send(JSON.stringify(clearResponse));
				} catch (_) {}
				break;
			}

			case 'dtmf': {
				const dtmfData = data.dtmf || {};
				const digit = dtmfData.digit || 'unknown';
				const duration = dtmfData.duration || 'N/A';
				const dtmfStreamSid = data.stream_sid || session.streamSid;
				const dtmfResponse = {
					event: 'dtmf',
					stream_sid: dtmfStreamSid,
					dtmf: { digit, duration },
				};
				try {
					session.websocket && session.websocket.send(JSON.stringify(dtmfResponse));
				} catch (_) {}
				break;
			}

			case 'mark': {
				const markData = data.mark || {};
				const markName = markData.name || 'unknown';
				const markStreamSid = data.stream_sid || session.streamSid;
				const markResponse = {
					event: 'mark',
					stream_sid: markStreamSid,
					mark: { name: markName },
				};
				try {
					session.websocket && session.websocket.send(JSON.stringify(markResponse));
				} catch (_) {}
				break;
			}

			case 'stop': {
				await session.close();
				break;
			}

			default:
				// Unknown event - safely ignore
				break;
		}
	},

	/**
	 * Start an outbound call (delegates to exported function)
	 */
	async startOutboundCall(options: any, logger: any, providerConfig: any) {


        const sub_domain = GlobalEnv.SUB_DOMAIN;
        const account_sid = GlobalEnv.ACCOUNT_SID;
        const api_key = GlobalEnv.API_KEY;
        const api_token = GlobalEnv.API_TOKEN;
        const app_id = GlobalEnv.APP_ID;
        const default_from = GlobalEnv.DEFAULT_FROM;

        if (!sub_domain || !account_sid || !api_key || !api_token) {
            throw new Error('Missing Exotel credentials in providerConfig (sub_domain, account_sid, api_key, api_token)');
        }
        if (!app_id) {
            throw new Error('app_id is required for Exotel outbound calls');
        }

        const { to_number, from_number = {} } = options || {};
        if (!to_number || typeof to_number !== 'string' || !to_number.trim()) {
            throw new Error('to_number is required');
        }

		const callerId =
            typeof from_number === 'string' && from_number.trim().length > 0
                ? from_number.trim()
                : default_from;

        // function buildPublicBase(protocolPreference:any) {
        //     const host = process.env.PUBLIC_HOSTNAME || 'localhost';
        //     return protocolPreference === 'http' ? `https://${host}` : `wss://${host}`;
        // }

        const payload = {
            From: to_number,
            CallerId: callerId,
            Url: `http://my.exotel.com/${account_sid}/exoml/start_voice/${app_id}`,
            // StatusCallback: status_callback || `${buildPublicBase('http')}/exotel/callback`, //opt
            // StatusCallbackEvent: 'initiated ringing answered completed failed', //opt
            // CustomField: JSON.stringify({ flow: 'app', ...custom_fields }), //opt
            // TimeLimit: time_limit || undefined, //opt
            // TimeOut: time_out || undefined,  //opt
            // Recording: recording ?? 'false', //opt
        };

        const endpoint = `https://${api_key}:${api_token}@${sub_domain}/v1/Accounts/${account_sid}/Calls/connect.json`;

        let exotelResponse = null;
        try {
            logger && logger.info(`Exotel outbound call endpoint: ${endpoint}`);
            const formData = new FormData();
            Object.entries(payload).forEach(([key, value]) => {
                if (value !== undefined) {
                    formData.append(key, value);
                }
            });
            const headers = { ...formData.getHeaders(), Accept: 'application/json' };
            const apiResp = await axios.post(endpoint, formData, { headers });
            exotelResponse = apiResp.data;
        } catch (err:any) {
            logger && logger.error(`Exotel outbound call failed: ${err.message}`);
            exotelResponse = { error: err.message, data: err.response?.data };
        }

        return {
            request: payload,
            response: exotelResponse,
            provider: 'exotel',
        };
    },
};

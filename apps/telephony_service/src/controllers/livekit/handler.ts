const { AccessToken } = require("livekit-server-sdk");
import { GlobalEnv } from '../../config/env';
import { apiResponse} from "@transcell-backend/shared-utils";
import axios from "axios";
import Service from "./service";
const newService = new Service()

class Handler {

    async createToken(req: any, res: any) {
        try {
            const { lead_id,mobile_number } = req.body;

            // if (!agent_id) {
            //     return res.status(400).json({ error: 'Agent ID is required' });
            // }

            // const agent_config = await agentConfigService.getById(parseInt(agent_id));

            // if (!agent_config) {
            //     return res.status(404).json({ error: 'Agent config not found' });
            // }

            // if(company_id){
            //     agent_config.company_id = parseInt(company_id);
            // }

            // Generate a random room name
            const roomName = Math.random().toString(36).slice(7);
            const apiKey = GlobalEnv?.LIVEKIT_API_KEY;
            const apiSecret = GlobalEnv?.LIVEKIT_API_SECRET;
            
            if (!apiKey || !apiSecret) {
                return res.status(500).json({ error: "LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set" });
            }

            // Create metadata using the shared function
            // const metadata = await createCallMetadata(agent_config);

            const tokenData = {
                identity: "human",
                // metadata: metadata,
            }

            const at = new AccessToken(apiKey, apiSecret, tokenData);
            at.addGrant({
                room: roomName,
                roomJoin: true,
                canPublish: true,
                canPublishData: true,
                canSubscribe: true,
                canUpdateOwnMetadata: true,
            });

            const result = {
                success: true,
                accessToken: await at.toJwt(),
                url: GlobalEnv.LIVEKIT_URL,
            };

            await newService.updateLead({ id: lead_id }, {live_room_name: roomName });
             axios.post(`http://localhost:3005/api/v1/transcell/telephony/outgoing-call`, {
                to_number: mobile_number,
                

                //room name passing
            });
            return res.status(200).json(apiResponse.SUCCESS_RESP(result, "Token Retrieved Successfully"))

        } catch (error:any) {
            console.error('Error in createToken handler:', error);
            res.status(500).json({ error: error.message });
        }
    }


}

export default Handler

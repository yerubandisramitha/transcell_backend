
import Service from "./service";
const newService = new Service()
import { apiResponse ,JsonWebToken,generateRandomDigits, TerritoryManager, getOne} from "@transcell-backend/shared-utils";
const jsonWebToken = new JsonWebToken();

import { GlobalEnv } from '../../config/env'

import { SendEmailOrSMS } from '../../shared/utils/helpers/email_or_sms';

// Initialize email service
// let emailService: EmailService | null = null;
// const getEmailService = () => {
//     if (!emailService) {
//         emailService = new EmailService({
//             email: GlobalEnv.GMAIL_EMAIL,
//             appPassword: GlobalEnv.GMAIL_APP_PASSWORD
//         });
//     }
//     return emailService;
// };

class Handler {

    async create(req: any, res: any, next: any) {
        try {
            let { body, headers } = req

            const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let user_resp = null;
            if (orConditions.length > 0) {
                let get_query = { $or: orConditions };
                user_resp = await newService.get(get_query);
            }
            if (user_resp) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Already Exists",
                    message: `User Already Exists`
                }, "User Already Exists"))
            }

            
            // let { body } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            body.is_active = true;
            body.created_by_id = decoded.ID;
            body.createdAt = new Date();
            let resp = await newService.create(body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Created Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async upsert(req: any, res: any, next: any) {
        try {
            let { body } = req
            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            // body.updated_by_id = decoded.ID;
            body.updatedAt = new Date();
            let query = {
                "$and": [
                    { "lookup_code": body?.lookup_code },
                    { "lookup_type": body?.lookup_type }
                ]
            }
            let resp = await newService.upsert(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Upserted Successfully'));

        } catch (err) {
            next(err);
        }
    }

    async update(req: any, res: any, next: any) {
        try {
            let { body, params } = req

                        const orConditions: any[] = [];
            if (body?.email && String(body.email).trim() !== '') {
                orConditions.push({ email: body.email });
            }
            if (body?.mobile_number && String(body.mobile_number).trim() !== '') {
                orConditions.push({ mobile_number: body.mobile_number });
            }

            // Only check for duplicates if at least one identifier is provided
            let user_resp:any = null;
            if (orConditions.length > 0) {
                let get_query = { $or: orConditions };
                user_resp = await newService.get(get_query);
            }
            if (user_resp && user_resp?.id !== parseInt(params?.id)) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Already Exists",
                    message: `User Already Exists`
                }, "User Already Exists"))
            }

            // let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            // body.updated_by_id = decoded.ID;
            body.updatedAt = new Date();
            let query = {
                "id": params?.id
            }
            let resp = await newService.update(query, body)

            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Updated Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async delete(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }
            let resp = await newService.delete(query)
            return res.status(200).json(apiResponse.SUCCESS_RESP(resp, 'User Deleted Successfully'));
        } catch (err) {
            next(err);
        }
    }

    async get(req: any, res: any, next: any) {
        try {
            let { params } = req
            let query = {
                "id": params?.id
            }

            let resp = await newService.get(query)
            if (resp) {
                return res.status(200).json(apiResponse.SUCCESS_RESP(resp, "User Retrieved Successfully"))
            } else {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "Record Not Found Error",
                    message: `Record Not Found`
                }, "Record Not Found"))
            }
        } catch (err) {
            next(err);
        }
    }

    async list(req: any, res: any, next: any) {
        try {
            let { query } = req
            let filterQuery: any = {}
            let and_conditions: any = []

            if (!(typeof query?.is_active === 'undefined')) {
                filterQuery.is_active = query?.is_active
            }
            if (query?.search) {
                filterQuery.$or = [
                    { "first_name": { $regex: query.search, $options: "i" } },
                    { "mobile_number": { $regex: query.search, $options: "i" } },
                    { "email": { $regex: query.search, $options: "i" } },
                    { "role.code": { $regex: query.search, $options: "i" } }
                ]
                delete query?.search
            }

            // Exclude records where role.code is SCELLCARE_LEAD or PREGEN
            and_conditions.push({ "role.code": { "$nin": ["SCELLCARE_LEAD", "PREGEN"] } })

            let sort = { "createdAt": -1 }
            let per_page = parseInt(query?.per_page) || -1
            let page_no = 1
            if ((!(typeof query?.page_no === 'undefined')) && parseInt(query?.page_no) !== 0) {
                page_no = parseInt(query?.page_no)
            }

            // Merge all conditions properly
            if (and_conditions.length > 0) {
                // If filterQuery already has conditions, add them to and_conditions
                if (Object.keys(filterQuery).length > 0) {
                    and_conditions.push(filterQuery);
                }
                filterQuery = { "$and": and_conditions };
            }

            let resp = await newService.list(filterQuery, per_page, page_no, sort)

            return res.status(200).json(apiResponse.SUCCESS_RESP_WITH_PAGINATION(resp?.pagination, resp?.resp, "User retrieved Successfully"))
        } catch (err) {
            next(err);
        }
    }


    async login(req:any, res:any, next:any) {
        try {
            const { body } = req
            console.log("Body in login handler ======>>>> ", body)
            
            // Try to find user by user_name first, then by email
            let userQuery = {
                $or: [
                    { user_name: body?.user_name },
                    { email: body?.user_name }
                ]
            };
            
            let resp: any 
            if (body?.role && body?.role != "" && body?.role != "SCELLCARE_LEAD") {
                resp = await newService.get(userQuery)
            } else if (body?.role && body?.role == "SCELLCARE_LEAD") {
                resp = await newService.getScellcareLead(userQuery)
            }

            if (!resp) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: `User not found`
                }, "User not found"))
            }

            if (resp?.is_active == false) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: `User Not Found`
                }, "User Not Found"))
            }

            // Check password separately
            if (resp?.password !== body?.password) {
                return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                    name: "Invalid Credential",
                    message: `Invalid Username or Password`
                }, "Invalid Username or Password"))
            }

            const data: any = {}
            let final_name = ''
            if(body?.role != "SCELLCARE_LEAD"){
                final_name = resp?.first_name + " " + resp?.last_name
            }else{
                final_name = resp?.mother_name
            }
            data.payload = {
                ID: resp?.id,
                role: resp?.role,
                name: final_name,
                email: resp?.email,
                mobile_number: resp?.mobile_number
            }

            if(body?.keep_logged_in){
                data.exp = "30d"
            }else{
                const expirationTime = GlobalEnv.EXPIRY_TIME
                data.exp = expirationTime
            }

            const token = await jsonWebToken.sign(data)
            const response = {
                id: resp?.id,
                role:resp?.role,
                name: final_name,
                email: resp?.email,
                mobile_number: resp?.mobile_number,
                username: resp?.user_name || "",
                profile_image: resp?.profile_image || "",
                token: token
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP(response, "Login Successfully"))
        } catch (err) {
            console.log("Handler Error in login===========>>>> ", err)
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Handler Error",
                message: `${err}`
            }, "Handler error"))
        }
    }

    async sendOTP(req: any, res: any, next: any) {
        try {
            const { body } = req;
            const { email, role } = body;

            if (!email || !role) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Validation Error",
                    message: "Email and role are required"
                }, "Email and role are required"));
            }

            // Check if user exists based on role
            let user: any;
            if (role.toUpperCase() === "SCELLCARE_LEAD" || role.toUpperCase() === "SCELLCARE LEAD") {
                user = await newService.getScellcareLead({ email: email });
            }else if (role.toUpperCase() === "TRANSVIDHAN_HOSPITAL" || role.toUpperCase() === "TRANSVIDHAN HOSPITAL") {
                user = await newService.getTransvidhanHospital({ doctor_email: email });
                if (!user) {
                    user = await newService.getTransvidhanHospital({ hospital_email: email });
                }
            }else if (role.toUpperCase() === "PREGEN" || role.toUpperCase() === "Pregen") {
                user = await newService.getPregen({ email: email });
            }else if (role.toUpperCase() === "TERRITORY_MANAGER" || role.toUpperCase() === "TERRITORY MANAGER") {
                const tmRecords: any = await getOne(TerritoryManager, { email: email });
                user = Array.isArray(tmRecords) ? tmRecords[0] : tmRecords;
            }else if (role === "Sales executive" || role.toUpperCase() === "SALES_EXECUTIVE") {
                user = await newService.getSalesExecutive({ email_address: email });
                if (!user) {
                    user = await newService.get({ email: email });
                    if (!user) {
                        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                            name: "User Not Found",
                            message: "No record found with this email"
                        }, "No record found"));
                    }
                }
            } else {
                user = await newService.get({ email: email, "role.code": role });
            }

            if (!user) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: "No record found with this email"
                }, "No record found"));
            }

            if (user.is_active === false) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Inactive User",
                    message: "User account is inactive"
                }, "User account is inactive"));
            }
            const otp = await generateRandomDigits(6)

            // Use default OTP
            // const otp = GlobalEnv.DEFAULT_OTP;
            
            // Calculate expiry time
            const expiresAt = new Date();
            expiresAt.setMinutes(expiresAt.getMinutes() + GlobalEnv.OTP_EXPIRY_MINUTES);

            // Save OTP to database
            await newService.createOTP({
                email: email,
                otp: otp,
                role: role.toUpperCase(),
                expiresAt: expiresAt,
                isUsed: false
            });

            // Send OTP via email using nodemailer
            // const userName = user.mother_name || user.first_name || "User";

            // Derive role code from incoming role and send it to notification service
            const roleCodeMap: Record<string, string> = {
                MASTER: 'MASTER',
                ADMIN: 'ADMIN',
                SALES_HEAD: 'SALES_HEAD',
                ACCOUNTS: 'ACCOUNTS',
                COUNSELLOR: 'COUNSELLOR',
                TELE_CALLER: 'TELE_CALLER',
                SALES_EXECUTIVE: 'SALES_EXECUTIVE',
                CHANNEL_PARTNER: 'CHANNEL_PARTNER',
                TRANSVIDAN_TECHNICAL: 'TRANSVIDAN_TECHNICAL',
                SCELLCARE_TECHNICAL: 'SCELLCARE_TECHNICAL',
                RELATIONSHIP_MANAGER: 'RELATIONSHIP_MANAGER',
                SCELLCARE_LEAD: 'SCELLCARE_LEAD',
                PREGEN: 'PREGEN',
                PREGEN_TECHNICAL: 'PREGEN_TECHNICAL',
                TERRITORY_MANAGER: 'TERRITORY_MANAGER',
            };

            // Normalise role string and map to one of the above codes
            let normalisedRole = role.toUpperCase().replace(/\s+/g, '_');
            const roleCode = roleCodeMap[normalisedRole] || normalisedRole;

            console.log("Sending LOGIN_OTP to roleCode:", roleCode, "for user ID:", user?.id);
            if(roleCode==="SCELLCARE_LEAD"){
                SendEmailOrSMS('LOGIN_OTP', roleCode, 0, user?.id, 0,0, otp)
            }else if(roleCode==="PREGEN"){
                SendEmailOrSMS('PREGEN_LOGIN_OTP', roleCode, 0, 0, user?.id,0, otp)
            }else if (role === "Sales executive" || role.toUpperCase() === "SALES_EXECUTIVE") {
                user = await newService.getSalesExecutive({ email_address: email });
                if(user){
                    SendEmailOrSMS('LOGIN_OTP', "ADMIN_SALES_EXECUTIVE", user?.id, 0, 0,0, otp)
                }else{
                    user = await newService.get({ email: email });
                    SendEmailOrSMS('LOGIN_OTP', roleCode, user?.id, 0, 0,0, otp)
                }
            }else if(roleCode === "TERRITORY_MANAGER"){
                 const tmRecords: any = await getOne(TerritoryManager, { email: email });
                 user = Array.isArray(tmRecords) ? tmRecords[0] : tmRecords;
                SendEmailOrSMS('LOGIN_OTP', roleCode, user?.id, 0, 0,0, otp)
            }else{    
                SendEmailOrSMS('LOGIN_OTP', roleCode, user?.id, 0, 0,0, otp)
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP({
                email: email,
                expiresIn: GlobalEnv.OTP_EXPIRY_MINUTES
            }, "OTP sent successfully to your email"));

        } catch (err) {
            console.error("Error in sendOTP:", err);
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Server Error",
                message: `${err}`
            }, "Failed to send OTP"));
        }
    }

    async verifyOTP(req: any, res: any, next: any) {
        try {
            const { body } = req;
            const { email, otp, role, keep_logged_in } = body;

            if (!email || !otp || !role) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Validation Error",
                    message: "Email, OTP, and role are required"
                }, "Email, OTP, and role are required"));
            }

            const isMasterOtp = String(otp).trim() === GlobalEnv.DEFAULT_OTP;

            // Find OTP record (skip lookup for master OTP)
            const otpRecord: any = isMasterOtp
                ? null
                : await newService.getOTP({
                      email: email,
                      otp: otp,
                      role: role.toUpperCase(),
                      isUsed: false,
                  });

            if (!otpRecord && !isMasterOtp) {
                return res.status(400).json(
                    apiResponse.FAILURE_RESP(
                        {},
                        {
                            name: "Invalid OTP",
                            message: "Invalid or expired OTP",
                        },
                        "Invalid or expired OTP"
                    )
                );
            }

            if (otpRecord) {
                // Check if OTP is expired
                if (new Date() > new Date(otpRecord.expiresAt)) {
                    return res.status(400).json(
                        apiResponse.FAILURE_RESP(
                            {},
                            {
                                name: "Expired OTP",
                                message: "OTP has expired",
                            },
                            "OTP has expired"
                        )
                    );
                }

                // Mark OTP as used
                await newService.updateOTP({ _id: otpRecord._id }, { isUsed: true });
            }
            
            // Get user details
            let user: any;
            let final_name = '';
            if (role.toUpperCase() === "SCELLCARE_LEAD" || role.toUpperCase() === "SCELLCARE LEAD") {
                user = await newService.getScellcareLead({ email: email });
            }else if (role.toUpperCase() === "TRANSVIDHAN_HOSPITAL" || role.toUpperCase() === "TRANSVIDHAN HOSPITAL") {
                user = await newService.getTransvidhanHospital({ doctor_email: email });
                if (!user) {
                    user = await newService.getTransvidhanHospital({ hospital_email: email });
                }
                if (user) {
                    user.role = "TRANSVIDHAN_HOSPITAL";
                    final_name = user.doctor_name || user.hospital_name || "";
                    user.email = email;
                    user.mobile_number = user.doctor_primary_phone || user.hospital_primary_phone || "";
                }
            }else if (role.toUpperCase() === "PREGEN" || role.toUpperCase() === "Pregen") {
                user = await newService.getPregen({ email: email });
            }else if (role.toUpperCase() === "TERRITORY_MANAGER" || role.toUpperCase() === "TERRITORY MANAGER") {
                const tmRecords: any = await getOne(TerritoryManager, { email: email });
                user = Array.isArray(tmRecords) ? tmRecords[0] : tmRecords;
                if (user) {
                    user.role = "TERRITORY_MANAGER";
                    final_name = user.name;
                    // email and mobile_number are already correctly named on TerritoryManager
                }
            }else if (role === "Sales executive" || role.toUpperCase() === "SALES_EXECUTIVE") {
                user = await newService.getSalesExecutive({ email_address: email });
                if (!user) {
                    user = await newService.get({ email: email });
                    if (!user) {
                        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                            name: "User Not Found",
                            message: "No record found with this email"
                        }, "No record found"));
                    }
                }else{
                    user.role = "SALES_EXECUTIVE";
                    final_name = user.full_name ;
                    user.email = user.email_address ;
                    user.mobile_number = user.primary_phone ;
                }
            } else {
                user = await newService.get({ email: email, "role.code": role  });
            }

            if (!user) {
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: "User not found"
                }, "User not found"));
            }

            // Generate token
            const data: any = {}
            if (role.toUpperCase() === "SCELLCARE_LEAD" || role.toUpperCase() === "SCELLCARE LEAD") {
                final_name = user.mother_name || "";
            }else if (role.toUpperCase() === "TRANSVIDHAN_HOSPITAL" || role.toUpperCase() === "TRANSVIDHAN HOSPITAL") {
                user.role = "TRANSVIDHAN_HOSPITAL";
                final_name = final_name;
            }else if (role.toUpperCase() === "TERRITORY_MANAGER" || role.toUpperCase() === "TERRITORY MANAGER") {
                user.role = "TERRITORY_MANAGER";
                final_name = final_name || user.name || "";
            }else if (role === "Sales executive" || role.toUpperCase() === "SALES_EXECUTIVE") {
                user.role = "SALES_EXECUTIVE";
                final_name = final_name; 
            }else {
                final_name = (user.first_name || "") + " " + (user.last_name || "");
            }

            data.payload = {
                ID: user.id,
                role: user.role,
                name: final_name,
                email: user.email,
                mobile_number: user.mobile_number
            }

            if (role.toUpperCase() === "SCELLCARE_LEAD" || role.toUpperCase() === "SCELLCARE LEAD") {
               data.payload.scellcare_id = user.scellcare_id;
            }else if (role.toUpperCase() === "PREGEN" || role.toUpperCase() === "Pregen") {
                data.payload.pregen_id = user.pregen_id;
            }

            if (keep_logged_in) {
                data.exp = "30d"
            } else {
                data.exp = GlobalEnv.EXPIRY_TIME
            }

            const token = await jsonWebToken.sign(data);
            
            const response = {
                id: user.id,
                role: user.role,
                name: final_name,
                email: user.email,
                mobile_number: user.mobile_number,
                username: user.user_name || "",
                profile_image: user.profile_image || "",
                token: token
            }

            return res.status(200).json(apiResponse.SUCCESS_RESP(response, "Login successful"));

        } catch (err) {
            console.error("Error in verifyOTP:", err);
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Server Error",
                message: `${err}`
            }, "Failed to verify OTP"));
        }
    }

    async updateProfile(req: any, res: any, next: any) {
        try {
            const { body } = req;
            const { user_name, profile_image } = body;
            
            // Get user ID from token
            const token = req.headers.authorization?.split(" ")[1];
            const decoded = await jsonWebToken.verify(token);
            const userEmail = decoded.email;
            console.log("user",user_name, userEmail)
            

            // Check if user_name is unique (if provided)
            if (user_name && user_name.trim()) {
                const usernameExists = await newService.checkUsernameExists(user_name.trim(), userEmail);
                if (usernameExists) {
                    return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                        name: "Username Exists",
                        message: "Username is already taken"
                    }, "Username already exists"));
                }
            }

            // Prepare update data
            const updateData: any = {};
            if (user_name && user_name.trim()) {
                updateData.user_name = user_name.trim();
            }
            // Handle profile_image - include empty string to remove image
            if (profile_image !== undefined) {
                updateData.profile_image = profile_image;
            }
            updateData.updatedAt = new Date();

            // Update profile
            const resp = await newService.updateProfile(userEmail, updateData);

            // Return only necessary fields (exclude password and sensitive data)
            const profileResponse = {
                id: resp.id,
                username: resp.user_name || "",
                profile_image: resp.profile_image || "",
                email: resp.email || "",
                mobile_number: resp.mobile_number || "",
                role: resp.role || {},
                first_name: resp.first_name || "",
                last_name: resp.last_name || ""
            };

            return res.status(200).json(apiResponse.SUCCESS_RESP(profileResponse, "Profile updated successfully"));

        } catch (err) {
            console.error("Error in updateProfile:", err);
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Server Error",
                message: `${err}`
            }, "Failed to update profile"));
        }
    }

    async getProfile(req: any, res: any, next: any) {
        try {
            // Get user data from token
            const token = req.headers.authorization?.split(" ")[1];
            const decoded = await jsonWebToken.verify(token);
            const userEmail = decoded.email;
            // const userId = decoded.ID;
            console.log("getProfile - userEmail:", userEmail)

            if (!userEmail) {
                return res.status(400).json(apiResponse.FAILURE_RESP({}, {
                    name: "Missing Email",
                    message: "Email not found in token"
                }, "Email not found in token"));
            }
            
            console.log("Looking up user by email:", userEmail);
            
            // Fetch user from User collection based on email
            let resp:any = await newService.get({ email: userEmail });
            console.log("Found user:", resp);
            
            if (resp && !Array.isArray(resp)) {
                // Return only necessary profile fields
                const profileData = {
                    id: (resp as any).id,
                    username: (resp as any).user_name || "",
                    profile_image: (resp as any).profile_image || "",
                    email: (resp as any).email || "",
                    mobile_number: (resp as any).mobile_number || "",
                    role: (resp as any).role || {},
                    first_name: (resp as any).first_name || "",
                    last_name: (resp as any).last_name || ""
                };
                
                return res.status(200).json(apiResponse.SUCCESS_RESP(profileData, "Profile retrieved successfully"));
            } else {
                const userRoleCode = resp?.role?.code;
                if (userRoleCode === 'SALES_EXECUTIVE') {
                    resp = await newService.getSalesExecutive({ email_address: userEmail });
                }
                return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                    name: "User Not Found",
                    message: "User not found"
                }, "User not found"));
            }
        } catch (err) {
            console.error("Error in getProfile:", err);
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Server Error",
                message: `${err}`
            }, "Failed to get profile"));
        }
    }

    async getSalesExecutive(req: any, res: any, next: any) {
        try {
            console.log("Inside getSalesExecutive handler");
            let {   headers } = req
            let decoded = await jsonWebToken.verify((headers.authorization).split(" ")[1]);
            let decoded_role: any = (typeof decoded.role === 'string') ? decoded.role : decoded.role?.code;
            console.log("Decoded role:", decoded_role);
            if (decoded_role === "Sales executive" || decoded_role.toUpperCase() === "SALES_EXECUTIVE") {
                console.log("Fetching sales executive by email_address");
                let user = await newService.getSalesExecutive({ email_address: decoded.email });

                let responseData: any = {
                    is_sales_executive: true
                };
                console.log("Found sales executive:", user);
                if (!user) {
                    user = await newService.get({ email: decoded.email });
                    console.log("Fallback - Found user:", user);
                    responseData.is_sales_executive = false;
                    if (!user) {
                        return res.status(404).json(apiResponse.FAILURE_RESP({}, {
                            name: "User Not Found",
                            message: "No record found with this email"
                        }, "No record found"));
                    }else{
                          return res.status(200).json(apiResponse.SUCCESS_RESP(responseData, "User Retrieved Successfully"))
                    }
                }else{
                      return res.status(200).json(apiResponse.SUCCESS_RESP(responseData, "User Retrieved Successfully"))
                }
            }
        }catch (err) {
            console.error("Error in getSalesExecutive:", err);
            return res.status(500).json(apiResponse.FAILURE_RESP({}, {
                name: "Server Error",
                message: `${err}`
            }, "Failed to get sales executives"));
        }
    }
}

export default Handler



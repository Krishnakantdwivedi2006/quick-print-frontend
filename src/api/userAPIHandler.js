import * as userAPI from "./userAPI";


class UserAPIHandler {
    async createPrintRequest(data) {
        try {
            const response = await userAPI.createPrintRequest(data);
            return response.data;
        } catch (error) {
            throw error;
        }
    }
} 


export default UserAPIHandler;

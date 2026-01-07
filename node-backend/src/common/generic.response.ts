
export class SuccessResponse {

    public static toJson( data: any) {
        return {
            success: true,
            data,
        };
    }
}

export class ErrorResponse {
    public static toJson(message: string) {
        return {
            success: false,
            message,
        };
    }
}
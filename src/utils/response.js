
function success(data, message = "Request successful") {
    return {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            success: true,
            message,
            data
        })
    };
}

function error(statusCode, message) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            success: false,
            message
        })
    };
}

module.exports = {
    success,
    error
};

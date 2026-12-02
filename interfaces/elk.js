import fetch from "node-fetch";
const ELK_HOST = process.env.ELK_HOST;
const ELK_BASIC_AUTH = 'Basic ' + Buffer.from(process.env.ELK_USER + ":" + process.env.ELK_PASS).toString('base64')
export const indexBulkDataToELK = async (index, batch) => {
    try {
        let batchtBody = '';
        batch.forEach((data) => {
            batchtBody += JSON.stringify(data) + '\n';
        });
        const res = await fetch(
            `${ELK_HOST}/${index}/_bulk`,
            {
                method: "PUT",
                body: batchtBody,
                headers: { "Content-Type": "application/json", 'Authorization': ELK_BASIC_AUTH },
            }
        );
        let resut = await res.json();
        return resut;

    } catch (err) {
        console.log(err.message); //can be console.error
        throw (err)
    }
};


export const getDataFromELK = async (index, query) => {
    try {
        const res = await fetch(
            `${ELK_HOST}/${index}/_search`,
            {
                method: "POST",
                body:query,
                headers: { "Content-Type": "application/json", 'Authorization': ELK_BASIC_AUTH },
            }
        );
        let resut = await res.json();
        return resut;
    } catch (err) {
        console.log(err.message); //can be console.error
        throw (err)
    }
};
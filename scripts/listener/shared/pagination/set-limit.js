export default async function (target, options, utility) {
    const { client } = utility;
    try {
        client.setParam("limit", target.value);
        await client.refresh();
    } catch(error) {
        console.log(error)
    }
}
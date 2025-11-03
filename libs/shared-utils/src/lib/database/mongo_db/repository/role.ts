import Role from '../models/role';

const CreateRole = async (data:any) => {
    return await Role.create(data);
};

const UpdateRole = async (query:any, data:any) => {
    return await Role.findOneAndUpdate(query, data);
};

const DeleteRole = async (query:any) => {
    return await Role.deleteOne(query);
};

const GetRole = async (query:any) => {
    return await Role.findOne(query).lean();
};

const ListRole = async (query:any, per_page:any, page_no:any, sort:any, projection:any) => {
    if (per_page == -1) {
        return await Role.find(query)
            .select(projection)
            .sort(sort)
            .lean();
    }
    return await Role.find(query)
        .select(projection)
        .sort(sort)
        .skip((page_no - 1) * per_page)
        .limit(per_page)
        .lean();
};
const GetPaginationForRole = async (query:any, per_page:any, page_no:any, sort:any) => {
    if (per_page == -1) {
        let total_record = await Role.countDocuments(query);

        let pagination = {
            "per_page": per_page,
            "page_no": page_no,
            "total_rows": total_record,
            "total_pages": 1
        }
        return pagination
    }
    else {

        let total_record = await Role.countDocuments(query);

        let total_pages = Math.ceil(total_record / per_page)
        let pagination = {
            "per_page": per_page,
            "page_no": page_no,
            "total_rows": total_record,
            "total_pages": total_pages
        }
        return pagination
    }
};

const GetCountForRole = async (query:any) => {
    let total_record = await Role.countDocuments(query);
    return total_record
};
const UpsertRole = async (query:any, data:any) => {
    return await Role.findOneAndUpdate(query, data, { upsert: true });
}

export {
    CreateRole,
    UpdateRole,
    DeleteRole,
    GetRole,
    ListRole,
    UpsertRole,
    GetPaginationForRole,
    GetCountForRole
}
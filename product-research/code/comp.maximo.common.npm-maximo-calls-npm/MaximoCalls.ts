import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from "rxjs";

export class MaximoCalls {

    http!: HttpClient;
    MaximoUrl !: string;
    authHeader !: object;
    user !: string;
    GENERIC_IT_TICKET_CLASSSTRUCTUREID: number = 1305;

    constructor() {
    }

    setHttp(http: HttpClient): void {
        this.http = http;
    }

    setMaximoUrl(url: string): void {
        this.MaximoUrl = url;
    }


    private get(tail_url: string): Observable<any> {
        return this.http.get(this.MaximoUrl + tail_url, this.authHeader)
    }
    private getWithObjectParams(tail_url: string, structureFilterObject: any): Observable<any> {
        var urlParams: HttpParams = new HttpParams();

        for (var prop in structureFilterObject) {
            if (Array.isArray(structureFilterObject[prop])) {
                if (structureFilterObject[prop].length > 0) {
                    urlParams = urlParams.append(prop, structureFilterObject[prop])
                }
            } else if (structureFilterObject[prop]) {
                urlParams = urlParams.append(prop, structureFilterObject[prop])
            }
        }

       let options = {params: urlParams}

        return this.http.get(this.MaximoUrl + tail_url, Object.assign(options, this.authHeader))
    }
    private post(tail_url: string, body: any): Observable<any> {
        return this.http.post(this.MaximoUrl + tail_url, body, this.authHeader);
    }

    private post_noauth(tail_url: string, body: any) {
        return this.http.post<any>(this.MaximoUrl + tail_url, body)
      }

    private postWithObject(tail_url: string, body: any): Observable<any> {
        return this.http.post(this.MaximoUrl + tail_url, body, this.authHeader);
    }

    private patchWithObject(tail_url: string, body: any): Observable<any> {
        return this.http.patch(this.MaximoUrl + tail_url, body, this.authHeader);
    }


    /****************************************************************************
     * Login/Logout Calls
     * **************************************************************************/

    public MaximoLoginCheck(username: string, password: string): Observable<any> {
        return this.http.get(this.MaximoUrl + '/logincheck', { responseType: 'text', headers: { 'Authorization': 'Basic ' + btoa(username + ':' + password) } });
    }

    public setCredentials(username: string, password: string): void {
        this.authHeader = { responseType: 'json', withCredentials: true, headers: { Authorization: 'Basic ' + btoa(username + ':' + password), 'Content-Type': 'application/json' } };
        this.user = username
    }

    public getCurrentUser(): string {
        return this.user;
    }


    public clearCredentials(): void {
        this.authHeader = {};
    }


    /****************************************************************************
   * Utility Functions
   * **************************************************************************/
    public extractErrorString(error: any): string {
        let unknownMessage = 'Unknown Error has occured, contact the Maximo Administrator';
        console.log('type: ' + typeof (error))
        console.log(JSON.stringify(error))
        if (error.status >= 400 && error.status <= 500) {
            let message = unknownMessage
            let jsonbody = error.error
            if (jsonbody.error) {
                if (jsonbody.error.message) {
                    message = jsonbody.error.message
                }
            }

            return message

        } else {
            return unknownMessage
        }
    }
    /****************************************************************************
     * Get calls for retrieving data
     * **************************************************************************/


    /**
     * Calls maximo to get workorder data from the system.
     */
    getUserWorkOrders(
        owner: string,
        status: string[],
        assetnum: string,
        wonum: string,
        siteid: string[],
        location: string,
        classification: string,
        parent: string,
        istask: boolean
    ) {

        let filter = {
            owner: owner,
            status: status,
            assetnum: assetnum,
            wonum: wonum,
            siteid: siteid,
            location: location,
            classification: classification,
            parent: parent,
            istask: istask
        }

        return this.getWithObjectParams('/wo', filter);
    }




    /**
     * returns the observable to the current open service requests of the logged in user.
     */
    getServiceRequests(
        owner: string,
        ownergroup: string,
        reportedby: string,
        affectedperson: string,
        ticketid: string,
        status: string[],
        classification: string,
        searchUnassigned: boolean,
        savedQuery: string,
        siteid: string[]
    ) {

        let srParams = {
            'owner': owner,
            'ownergroup': ownergroup,
            'reportedby': reportedby,
            'affectedperson': affectedperson,
            'ticketid': ticketid,
            'status': status,
            'classification': classification,
            'searchUnassigned': searchUnassigned,
            'savedQuery': savedQuery,
            'siteid': siteid
        }
        //shallow copy

        if (searchUnassigned) {
            srParams.owner = '';
            srParams.ownergroup = '';
        }

        return this.getWithObjectParams('/sr', srParams);
    }

    getWO(wonum: string) {
        return this.get('wo/' + wonum);
    }

    getLaborRecords(wonum: string) {
        var laborUrl = '/wo/' + wonum + '/labor'
        return this.get(laborUrl);
    }

    private getWOChildren(parentWonum: string, getTasks: boolean) {
        var searchBody = {
            "parent": parentWonum,
            "task": getTasks
        };
        return this.getWithObjectParams('/wo', searchBody);
    }

    getWOChildTasks(parentWonum: string) {
        return this.getWOChildren(parentWonum, true);
    }

    getWOChildWorkorders(parentWonum: string) {
        return this.getWOChildren(parentWonum, false);
    }


    getMaterialTransRecords(wonum: string) {
        var materialTransUrl = '/wo/' + wonum + '/material'
        return this.get(materialTransUrl);
    }

    searchInventory(
        catalogcode: string,
        binnum: string,
        itemnum: string,
        description: string,
        modelnum: string,
        location: string[],
        siteid: string[],
        minimumquantity: number
    ) {

        let filter = {
            catalogcode: catalogcode,
            binnum: binnum,
            itemnum: itemnum,
            description: description,
            modelnum: modelnum,
            location: location,
            siteid: siteid,
            minimumquantity: minimumquantity
        }
        return this.getWithObjectParams('/inventory', filter);
    }

    /**
     * Search for people
     */
    searchPeople(username: string) {
        let usernameSearch = {
            "username": username
        };

        return this.getWithObjectParams('/person', usernameSearch);
    }

    getPersonFromEmployeeID(empId: string) {
        return this.get('/person/' + empId);
    }

    /**
     * Search for Locations. location and site are required, type is not
     */
    searchLocations(location: string, siteid: string, type: string) {
        let searchparams = {
            "location": location,
            "siteid": siteid,
            "type": type
        }

        return this.getWithObjectParams('/location', searchparams);
    }

    getStorerooms() {
        return this.get('/location/storerooms')
    }

    searchAssets(assetnum: string, siteid: string[]) {

        let assetSearch = {
            "assetnum": assetnum,
            "siteid": siteid
        }
        return this.getWithObjectParams('/asset', assetSearch);
    }

    issueWOSavedQuery(href: string) {
        var queryBody = {
            query_url: href
        }
        return this.getWithObjectParams('/wo/query', queryBody)
    }

    /**
     * Issue a Workorder query. Uses the shared wo select statement
     */
    issueSRSavedQuery(href: string) {
        var queryBody = {
            "query_url": href
        }
        return this.getWithObjectParams('/sr/query', queryBody)
    }

    /**
     * Returns any saved query for the WO Tracking applicaiton.
     * Will get any public, or private user queries
     */
    getWOSavedQueries() {
        return this.get('/objectstructure/mxwo')
    }

    /**
     * Returns any saved query for the SR applicaiton.
     * Will get any public, or private user queries
     */
    getSRSavedQueries() {
        return this.get('/objectstructure/mxsr')
    }

    getWOWorkLog(wonum: string) {
        return this.get('/wo/' + wonum + '/worklog')
    }

    getWOCommLog(wonum: string) {
        return this.get('/wo/' + wonum + '/commlog')
    }

    getSRWorkLog(srnum: string) {
        return this.get('/sr/' + srnum + '/worklog')
    }

    getSRCommLog(srnum: string) {
        return this.get('/sr/' + srnum + '/commlog')
    }

    getDomainList(domainName: string) {
        return this.get('/domains/' + domainName)
    }

    getSRSavedStatuses() {
        return this.getDomainList('SRSTATUS');
    }
    getWOSavedStatuses() {
        return this.getDomainList('WOSTATUS');
    }
    getAssetData(assetid: string) {
        return this.get('/asset/' + assetid);
    }

    /****************************************************************************
     * Setter calls for updating/creating resources
     * **************************************************************************/

    setLaborHours(
        laborCode: string,
        refwo: string,
        enteredastask: boolean,
        hours: number,
        siteid: string
    ) {
        let laborHoursBody =
            {
                "laborcode": laborCode,
                "enteredastask": enteredastask,
                "regularhrs": hours,
                "siteid": siteid
            }
            ;
        return this.postWithObject('/wo/' + refwo + '/labor', laborHoursBody)
    }

    /**
     * Used to issue materials on a workorder
     */
    setMaterialTransaction(
        assetnum: string,
        location: string,
        binnum: string,
        issueto: string,
        issuetype: string,
        itemnum: string,
        quantity: number,
        refwo: string,
        siteid: string,
        storeloc: string,
        tositeid: string
    ) {

        let body =
            {
                "assetnum": assetnum,
                "location": location,
                "issueto": issueto,
                "binnum": binnum,
                "issuetype": issuetype,
                "itemnum": itemnum,
                "itemsetid": "IGENTEX",
                "linetype": "ITEM",
                "orgid": "Gentex",
                "quantity": quantity,
                "sendersysid": "Maximo Technician App",
                "siteid": siteid,
                "storeloc": storeloc,
                "tositeid": tositeid
            }

        return this.postWithObject('/wo/' + refwo + '/material', body)
    }

    addSRworkLog(
        srNum: string,
        summary: string,
        details: string,
        clientViewable: boolean
    ) {
        var body =
            {
                "description": summary,
                "description_longdescription": details,
                "clientviewable": clientViewable,
                "refObjectNum": srNum
            }
            ;
        return this.postWithObject('/sr/' + srNum + '/worklog', body);
    }

    addWOWorkLog(
        wonum: string,
        summary: string,
        details: string,
        clientViewable: boolean
    ) {
        var body =
            {
                "description": summary,
                "description_longdescription": details,
                "clientviewable": clientViewable,
                "refObjectNum": wonum
            }
            ;
        return this.postWithObject('/wo/' + wonum + '/worklog', body);
    }

    changeWOStatus(
        wonum: string,
        newStatus: string,
        memo: string
    ) {
        var body =
            {
                "np_statusmemo": memo,
                "status": newStatus
            };
        return this.patchWithObject('/wo/' + wonum, body);
    }

    changeSRStatus(
        srnum: string,
        newStatus: string,
        memo: string
    ) {
        var body =
            {
                "np_statusmemo": memo,
                "status": newStatus
            };
        return this.patchWithObject('/sr/' + srnum, body);
    }

    createWorkOrder(
        description: string,
        siteid: string,
        status: string,
        parent: string,
        owner: string,
        estdur: string,
        location: string,
        asset: string,
        isTask: boolean,
        sequence: number,
        taskid: number,
        worktype: string
    ) {
        var body =
            {
                "description": description,
                "siteid": siteid,
                "parent": parent,
                "sequence": sequence,
                "estdur": estdur,
                "location": location,
                "assetnum": asset,
                "taskid": taskid,
                "owner": owner,
                "istask": isTask,
                "worktype": worktype
            }
            ;
        return this.postWithObject('/wo', body);
    }

    /**
     * 
     * @param description Description of SR
     * @param siteid 
     * @param longDescription Make sure to include " on start and end
     * @param owner 
     * @param classstructureid 
     */
    createSR(
        description: string,
        siteid: string,
        longDescription: string,
        classstructureid: number,
        owner?: string
    ) {
        var body =
            {
                location: location,
                description_longdescription: longDescription,
                classstructureid: classstructureid,
                owner: owner,
                siteid: siteid,
                description: description
            }
            ;
        return this.postWithObject('/sr', body);
    }

    createOpenSR(description: string, siteid: string, longDescription: string, owner: string, classstructureid: number) {
        var body =
          {
            "description_longdescription": longDescription,
            "classstructureid": classstructureid,
            "owner": owner,
            "siteid": siteid,
            "description": description
          }
          ;
        return this.post_noauth('/sr/open', body);
      }
    
      createBugSR(description: string, longDescription: string, uniqueUser: string) {
        return this.createOpenSR(description, 'GENTEXMI', '<div>Submitted by: ' + uniqueUser + '</div>' + longDescription, '', this.GENERIC_IT_TICKET_CLASSSTRUCTUREID);
      }

    updateSR(
        srnum: string,
        owner: string
    ) {
        let body = { "owner": owner };
        return this.patchWithObject('/sr/' + srnum, body);
    }

    updateWO(
        wonum: string,
        owner: string
    ) {
        let body = { "owner": owner };
        return this.patchWithObject('/wo/' + wonum, body);
    }

}
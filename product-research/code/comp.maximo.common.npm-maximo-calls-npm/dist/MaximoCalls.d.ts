import { HttpClient } from '@angular/common/http';
import { Observable } from "rxjs";
export declare class MaximoCalls {
    http: HttpClient;
    MaximoUrl: string;
    authHeader: object;
    user: string;
    GENERIC_IT_TICKET_CLASSSTRUCTUREID: number;
    constructor();
    setHttp(http: HttpClient): void;
    setMaximoUrl(url: string): void;
    private get(tail_url);
    private getWithObjectParams(tail_url, structureFilterObject);
    private post(tail_url, body);
    private post_noauth(tail_url, body);
    private postWithObject(tail_url, body);
    private patchWithObject(tail_url, body);
    /****************************************************************************
     * Login/Logout Calls
     * **************************************************************************/
    MaximoLoginCheck(username: string, password: string): Observable<any>;
    setCredentials(username: string, password: string): void;
    getCurrentUser(): string;
    clearCredentials(): void;
    /****************************************************************************
   * Utility Functions
   * **************************************************************************/
    extractErrorString(error: any): string;
    /****************************************************************************
     * Get calls for retrieving data
     * **************************************************************************/
    /**
     * Calls maximo to get workorder data from the system.
     */
    getUserWorkOrders(owner: string, status: string[], assetnum: string, wonum: string, siteid: string[], location: string, classification: string, parent: string, istask: boolean): Observable<any>;
    /**
     * returns the observable to the current open service requests of the logged in user.
     */
    getServiceRequests(owner: string, ownergroup: string, reportedby: string, affectedperson: string, ticketid: string, status: string[], classification: string, searchUnassigned: boolean, savedQuery: string, siteid: string[]): Observable<any>;
    getWO(wonum: string): Observable<any>;
    getLaborRecords(wonum: string): Observable<any>;
    private getWOChildren(parentWonum, getTasks);
    getWOChildTasks(parentWonum: string): Observable<any>;
    getWOChildWorkorders(parentWonum: string): Observable<any>;
    getMaterialTransRecords(wonum: string): Observable<any>;
    searchInventory(catalogcode: string, binnum: string, itemnum: string, description: string, modelnum: string, location: string[], siteid: string[], minimumquantity: number): Observable<any>;
    /**
     * Search for people
     */
    searchPeople(username: string): Observable<any>;
    getPersonFromEmployeeID(empId: string): Observable<any>;
    /**
     * Search for Locations. location and site are required, type is not
     */
    searchLocations(location: string, siteid: string, type: string): Observable<any>;
    getStorerooms(): Observable<any>;
    searchAssets(assetnum: string, siteid: string[]): Observable<any>;
    issueWOSavedQuery(href: string): Observable<any>;
    /**
     * Issue a Workorder query. Uses the shared wo select statement
     */
    issueSRSavedQuery(href: string): Observable<any>;
    /**
     * Returns any saved query for the WO Tracking applicaiton.
     * Will get any public, or private user queries
     */
    getWOSavedQueries(): Observable<any>;
    /**
     * Returns any saved query for the SR applicaiton.
     * Will get any public, or private user queries
     */
    getSRSavedQueries(): Observable<any>;
    getWOWorkLog(wonum: string): Observable<any>;
    getWOCommLog(wonum: string): Observable<any>;
    getSRWorkLog(srnum: string): Observable<any>;
    getSRCommLog(srnum: string): Observable<any>;
    getDomainList(domainName: string): Observable<any>;
    getSRSavedStatuses(): Observable<any>;
    getWOSavedStatuses(): Observable<any>;
    getAssetData(assetid: string): Observable<any>;
    /****************************************************************************
     * Setter calls for updating/creating resources
     * **************************************************************************/
    setLaborHours(laborCode: string, refwo: string, enteredastask: boolean, hours: number, siteid: string): Observable<any>;
    /**
     * Used to issue materials on a workorder
     */
    setMaterialTransaction(assetnum: string, location: string, binnum: string, issueto: string, issuetype: string, itemnum: string, quantity: number, refwo: string, siteid: string, storeloc: string, tositeid: string): Observable<any>;
    addSRworkLog(srNum: string, summary: string, details: string, clientViewable: boolean): Observable<any>;
    addWOWorkLog(wonum: string, summary: string, details: string, clientViewable: boolean): Observable<any>;
    changeWOStatus(wonum: string, newStatus: string, memo: string): Observable<any>;
    changeSRStatus(srnum: string, newStatus: string, memo: string): Observable<any>;
    createWorkOrder(description: string, siteid: string, status: string, parent: string, owner: string, estdur: string, location: string, asset: string, isTask: boolean, sequence: number, taskid: number, worktype: string): Observable<any>;
    /**
     *
     * @param description Description of SR
     * @param siteid
     * @param longDescription Make sure to include " on start and end
     * @param owner
     * @param classstructureid
     */
    createSR(description: string, siteid: string, longDescription: string, classstructureid: number, owner?: string): Observable<any>;
    createOpenSR(description: string, siteid: string, longDescription: string, owner: string, classstructureid: number): Observable<any>;
    createBugSR(description: string, longDescription: string, uniqueUser: string): Observable<any>;
    updateSR(srnum: string, owner: string): Observable<any>;
    updateWO(wonum: string, owner: string): Observable<any>;
}
